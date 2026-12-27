import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { cookies } from './auth.mjs'
import { RequestError } from './model.mjs'
import { catalog, fields, handlers, parseInput } from './tools-catalog.mjs'

const ttl = 5 * 60 * 1000
const expired = () => new RequestError(410, 'Quote expired. Request a new quote.')
const insufficient = () => new RequestError(409, 'Insufficient test credits')
const runFields = 'id, tool, title, status, cost, at, sessionId, result'

function uuid(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value))
    throw new RequestError(400, 'Expected UUID')
  return value
}

function openStore(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS accounts (
      owner TEXT PRIMARY KEY, balance INTEGER NOT NULL CHECK (balance >= 0)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ledger (
      seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, owner TEXT NOT NULL REFERENCES accounts,
      delta INTEGER NOT NULL, balance INTEGER NOT NULL CHECK (balance >= 0),
      reason TEXT NOT NULL, at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ledger_owner ON ledger(owner,seq);
    CREATE TABLE IF NOT EXISTS runs (
      seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, owner TEXT NOT NULL REFERENCES accounts,
      quoteId TEXT NOT NULL UNIQUE, tool TEXT NOT NULL, title TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('completed','failed')),
      cost INTEGER NOT NULL CHECK (cost > 0), at INTEGER NOT NULL, sessionId TEXT NOT NULL, result TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS runs_owner ON runs(owner,seq);
  `)
  return db
}

function transact(db, action) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const data = action()
    db.exec('COMMIT')
    return data
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function balance(db, owner) {
  return db.prepare('SELECT balance FROM accounts WHERE owner=?').get(owner)?.balance
}

function apply(db, owner, delta, reason, at) {
  const account = db
    .prepare(
      'UPDATE accounts SET balance=balance+? WHERE owner=? AND balance+?>=0 RETURNING balance',
    )
    .get(delta, owner, delta)
  if (!account) throw insufficient()
  db.prepare('INSERT INTO ledger(id,owner,delta,balance,reason,at) VALUES(?,?,?,?,?,?)').run(
    randomUUID(),
    owner,
    delta,
    account.balance,
    reason,
    at,
  )
  return account.balance
}

// A guest cookie is a capability. Only its hash is stored. Never open an
// account under a caller-specified identifier, including an unknown cookie.
function guest(db, req, res) {
  const jar = cookies(req, res)
  const token = jar.get('guest')
  const ownerOf = (key) => 'guest:' + createHash('sha256').update(key).digest('hex')
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    const owner = ownerOf(token)
    if (balance(db, owner) !== undefined) return { owner, binding: owner }
  }
  const value = randomBytes(32).toString('base64url')
  const owner = ownerOf(value)
  jar.set('guest', value, 365 * 86400, '/api/tools')
  return { owner, binding: owner }
}

export function toolService(file, auth) {
  let db
  // Never persist unconfirmed drafts or credentials in the ledger.
  const quotes = new Map()

  function discard(id) {
    clearTimeout(quotes.get(id)?.timer)
    quotes.delete(id)
  }

  function quote(owner, binding, body, now) {
    fields(body, ['tool', 'sessionId', 'input'])
    const { tool, sessionId } = body
    if (typeof tool !== 'string' || !Object.hasOwn(handlers, tool))
      throw new RequestError(400, 'Unknown tool')
    uuid(sessionId)
    const input = parseInput(tool, body.input)
    const { cost } = handlers[tool]
    const available = balance(db, owner)
    if (available < cost) throw insufficient()
    const quoteId = randomUUID()
    if (quotes.size >= 512) discard(quotes.keys().next().value)
    const timer = setTimeout(() => quotes.delete(quoteId), ttl).unref()
    quotes.set(quoteId, { owner, binding, tool, cost, sessionId, input, expires: now + ttl, timer })
    return { quoteId, cost, balance: available }
  }

  function confirm(owner, binding, body, now) {
    fields(body, ['quoteId', 'confirmed', 'simulateFailure'])
    const quoteId = uuid(body.quoteId)
    if (
      body.confirmed !== true ||
      (body.simulateFailure !== undefined && typeof body.simulateFailure !== 'boolean')
    )
      throw new RequestError(400, 'Confirmation required')
    const previous = db
      .prepare('SELECT ' + runFields + ' FROM runs WHERE owner=? AND quoteId=?')
      .get(owner, quoteId)
    if (previous) return { run: previous, balance: balance(db, owner) }
    const q = quotes.get(quoteId)
    if (!q || q.owner !== owner || q.binding !== binding || q.expires <= now) throw expired()
    const { tool, cost, sessionId, input } = q
    if (body.simulateFailure && tool !== 'video')
      throw new RequestError(400, 'Failure simulation is limited to the video test')
    const id = randomUUID()
    let available = apply(db, owner, -cost, tool, now)
    let status = 'completed',
      result
    try {
      if (body.simulateFailure) throw Error('Simulated failure')
      result = handlers[tool].execute(input, id)
      if (typeof result !== 'string' || !result.trim()) throw Error('Empty result')
    } catch {
      available = apply(db, owner, cost, 'refund', now)
      status = 'failed'
      result = input.language === 'zh' ? '测试失败，积分已退回。' : 'Test failed. Credits refunded.'
    }
    const title = input.name
    db.prepare('INSERT INTO runs(owner,quoteId,' + runFields + ') VALUES(?,?,?,?,?,?,?,?,?,?)').run(
      owner,
      quoteId,
      id,
      tool,
      title,
      status,
      cost,
      now,
      sessionId,
      result,
    )
    return {
      run: { id, tool, title, status, cost, at: now, sessionId, result },
      balance: available,
    }
  }

  function handle(path, req, res, body) {
    const get = path === '/api/tools'
    const run = path === '/api/tools/run'
    const refill = path === '/api/tools/test-refill'
    if (!get && !run && !refill && path !== '/api/tools/quote')
      throw new RequestError(404, 'Unknown tool endpoint')
    if (req.method !== (get ? 'GET' : 'POST')) throw new RequestError(405, 'Method not allowed')
    const principal = auth.toolPrincipal(req, res)
    db ??= openStore(file)
    const now = Date.now()
    const response = transact(db, () => {
      const { owner, binding } = principal ?? guest(db, req, res)
      const added = db
        .prepare('INSERT OR IGNORE INTO accounts (owner,balance) VALUES (?,0)')
        .run(owner)
      if (added.changes) apply(db, owner, 100, 'welcome', now)
      if (refill) {
        fields(body, ['confirmed'])
        if (body.confirmed !== true) throw new RequestError(400, 'Confirmation required')
        const prior = balance(db, owner)
        if (prior < 100) apply(db, owner, 100 - prior, 'test-refill', now)
        return { balance: balance(db, owner) }
      }
      if (run) return confirm(owner, binding, body, now)
      if (!get) return quote(owner, binding, body, now)
      const ledger = db
        .prepare(
          'SELECT id,delta,balance,reason,at FROM ledger WHERE owner=? ORDER BY seq DESC LIMIT 200',
        )
        .all(owner)
      const runs = db
        .prepare('SELECT ' + runFields + ' FROM runs WHERE owner=? ORDER BY seq DESC LIMIT 100')
        .all(owner)
      return { tools: catalog, balance: balance(db, owner), ledger, runs }
    })
    if (run) discard(body.quoteId)
    return response
  }

  return {
    handle,
    close() {
      for (const id of quotes.keys()) discard(id)
      db?.close()
      db = undefined
    },
  }
}
