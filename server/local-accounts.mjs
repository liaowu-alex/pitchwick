import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { RequestError } from './model.mjs'

const derive = promisify(scrypt)
const scryptV1 = { N: 65536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 }

function openAccounts(file) {
  if (file !== ':memory:') {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
    closeSync(openSync(file, 'a', 0o600))
  }
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS local_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL COLLATE NOCASE UNIQUE,
      salt BLOB NOT NULL,
      scrypt_v1 BLOB NOT NULL
    ) STRICT;
  `)
  return db
}

export function localAccounts(file) {
  let db
  let active = 0
  let attempts = []

  async function authenticate({ username, password, ...rest }, register) {
    if (
      Object.keys(rest).length ||
      typeof username !== 'string' ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/.test(username) ||
      typeof password !== 'string' ||
      !password.isWellFormed() ||
      password.length > 256 ||
      [...password].length < 12 ||
      [...password].length > 128
    ) {
      throw new RequestError(400, 'Invalid username or password format.')
    }

    // One loopback server, so bound both the whole server and repeated failures per name.
    const now = Date.now()
    const name = username.toLowerCase()
    attempts = attempts.filter((a) => a.at > now - 60_000)
    if (active >= 2 || attempts.length >= 30 || attempts.filter((a) => a.name === name).length >= 5)
      throw new RequestError(429, 'Too many attempts. Please try again in a minute.')
    const attempt = { at: now, name }
    attempts.push(attempt)
    active++
    try {
      db ??= openAccounts(file)
      const row = register
        ? undefined
        : db.prepare('SELECT * FROM local_users WHERE username=?').get(username)
      // Unknown usernames take the same derivation path as known usernames.
      const salt = row?.salt ?? randomBytes(16)
      const digest = await derive(password, salt, 32, scryptV1)
      let id
      if (register) {
        id = randomBytes(32).toString('hex')
        const result = db.prepare(
          'INSERT INTO local_users (id,username,salt,scrypt_v1) VALUES (?,?,?,?) ON CONFLICT(username) DO NOTHING',
        ).run(id, username, salt, digest)
        if (!result.changes) throw new RequestError(409, 'Username already in use.')
      } else {
        if (!row || !timingSafeEqual(digest, row.scrypt_v1))
          throw new RequestError(401, 'Incorrect username or password.')
        id = row.id
      }
      attempt.name = null
      return { id, name: row?.username ?? username, email: '', provider: 'local' }
    } finally {
      active--
    }
  }

  return { authenticate, close: () => db?.close() }
}
