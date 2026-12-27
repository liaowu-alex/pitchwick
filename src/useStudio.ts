import { syncEntryOption } from './files.ts'
import { useEffect, useRef, useState } from 'react'
import { parseRequest } from './adPlan.ts'
import { amazonPhotos } from './amazonPhotos.ts'
import { briefFromAmazon } from './amazon.ts'
import { inspectListing } from './listing.ts'
import { upload } from './render.ts'
import type { ProductKey, MarketCode } from './campaigns.ts'
import type { Channel } from './markets.ts'
import type { Lang } from './types.ts'
import {
  entryMode,
  studioMode,
  followUp,
  blank,
  openShelf,
  summary,
  turn,
  applySettings,
  example,
  previewChat,
  editedSession,
  advanceCard,
  cardReply,
  keepEdits,
  prepared,
  toolInput,
  toolCall,
  tools,
  scripted,
  valid,
  labels,
  type SessionData,
  type Summary,
  type Mode,
  type Sheet,
  type Receipt,
  type AccountData,
  type Quote,
  type Tool,
} from './studioData.ts'

export function useStudio(lang: Lang, owner: string, ai: boolean, open: () => void) {
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const label = labels(lang)
  const [d, set] = useState<SessionData>(() => blank(entryMode(location.search)))
  const [rows, index] = useState<Summary[]>([])
  const [loadError, warn] = useState(false)
  const [loaded, ready] = useState(false)
  const [error, report] = useState('')
  const [sheet, modal] = useState<Sheet>()
  const [busy, wait] = useState('')
  const [account, setAccount] = useState<AccountData>()
  const [quote, showPrice] = useState<Quote>()
  const [receipt, showRun] = useState<Receipt>()
  const [textModels, setTextModels] = useState<string[]>([])
  // Enabling a provider applies to this conversation only. Keep the opt-in out of storage.
  const [modelChoice, chooseModel] = useState({ sessionId: '', model: '' })
  const textModel = modelChoice.sessionId === d.id ? modelChoice.model : ''
  const switchModel = (model: string) => chooseModel({ sessionId: d.id, model })
  const useModel = ai && !!textModel && textModels.includes(textModel)
  useEffect(() => {
    if (!ai) return
    const controller = new AbortController()
    fetch('/api/models', { signal: controller.signal, cache: 'no-store', redirect: 'error' })
      .then((r) => (r.ok ? r.json() : { textModels: [] }))
      .then(({ textModels }) => {
        if (!controller.signal.aborted && Array.isArray(textModels))
          setTextModels(textModels.filter((id) => typeof id === 'string' && id))
      })
      .catch(() => {})
    return () => controller.abort()
  }, [ai])
  useEffect(() => {
    if (loaded) syncEntryOption('mode', d.mode === 'ask' ? 'cards' : 'auto')
  }, [d.mode, loaded])
  const [failure, simulate] = useState(false)
  const [removal, removeId] = useState<Summary>()
  const shelf = useRef<ReturnType<typeof openShelf> | null>(null)
  const controller = useRef<AbortController | null>(null)
  const pending = useRef<SessionData | null>(null)
  const saving = useRef(0)
  const epoch = useRef(0)
  const available = location.protocol !== 'file:'
  function save(id: string, entry?: SessionData) {
    shelf.current?.write(id, entry).catch(() => warn(true))
  }
  function flush() {
    clearTimeout(saving.current)
    const p = pending.current
    if (p) save(p.id, p)
    pending.current = null
  }
  function commit(data: SessionData, defer = false) {
    report('')
    const next = editedSession(data)
    set(next)
    clearTimeout(saving.current)
    pending.current = next
    index((old) => [summary(next), ...old.filter((x) => x.id !== next.id)])
    if (defer) saving.current = window.setTimeout(flush, 260)
    else flush()
  }
  function update(next: Partial<SessionData>) {
    commit(applySettings(d, next), true)
  }
  function navigate(next: SessionData) {
    // Mode and stage changes may update an existing draft, never create one.
    if (next.updated) commit(next)
    else {
      report('')
      set(next)
    }
  }
  function dismiss() {
    modal(undefined)
    report('')
    showPrice(undefined)
    simulate(false)
  }
  function start(mode: Mode = 'auto') {
    if (busy) return
    flush()
    dismiss()
    open()
    set(blank(mode))
    save('')
  }
  function mode(value: Mode, edit = false) {
    if (busy || (value === d.mode && !edit)) return
    dismiss()
    const next = edit && scripted(d) ? { ...d, mode: value, stage: 2 } : studioMode(d, value, lang)
    navigate(next)
  }
  function sample(key: ProductKey, market: MarketCode, channel: Channel, history = false) {
    if (!loaded || busy) return
    flush()
    dismiss()
    open()
    if (history) {
      set(previewChat(d, key, market, channel, lang))
      return
    }
    const item = example(key, market, channel, d.mode, lang, false, d)
    if (!d.name && !d.features && !d.prompt && !d.link && !d.turns.length && !d.photos.length)
      item.id = d.id
    commit(item)
  }
  function accept(source: Partial<SessionData>) {
    if (busy) return
    flush()
    dismiss()
    open()
    const item = { ...blank(d.mode), ...source }
    commit(item.mode === 'auto' && valid(item) ? prepared(item, lang) : item)
  }
  async function resume(id: string) {
    if (busy) return
    flush()
    dismiss()
    wait('load')
    try {
      const item = await shelf.current?.load(id)
      if (!item) throw Error()
      set(item)
      save(id)
      open()
    } catch {
      report(t('当前浏览器中找不到这次对话。', 'This chat is unavailable in this browser.'))
    } finally {
      wait('')
    }
  }
  function forget() {
    if (!removal) return
    const id = removal.id
    flush()
    if (id === d.id) set(blank(d.mode))
    index((old) => old.filter((x) => x.id !== id))
    shelf.current?.remove(id).catch(() => warn(true))
    dismiss()
  }
  async function refresh() {
    const current = ++epoch.current
    try {
      const data = await toolCall<AccountData>(owner)
      if (current === epoch.current) setAccount(data)
    } catch {
      if (current === epoch.current) setAccount(undefined)
    }
  }
  useEffect(() => {
    let alive = true
    async function restore() {
      try {
        const store = openShelf(owner)
        shelf.current = store
        const all = await store.list()
        const last = await store.selected()
        const item = last ? await store.load(last) : undefined
        if (!alive) return
        if (item) set({ ...item, mode: entryMode(location.search) })
        index(all.sort((a, b) => b.updated - a.updated))
      } catch {
        if (alive) warn(true)
      } finally {
        if (alive) ready(true)
      }
    }
    void restore()
    void refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', flush)
    return () => {
      alive = false
      controller.current?.abort()
      flush()
      void shelf.current?.close()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', flush)
    }
  }, [owner])

  function advance(stage: number) {
    if (busy) return
    const next = advanceCard(d, stage, lang)
    if (typeof next === 'string') report(next)
    else navigate(next)
  }
  async function attach(files: File[]) {
    if (!files.length || busy) return
    wait('photos')
    try {
      const images = await upload(files, 8 - d.photos.length)
      update({ photos: [...d.photos, ...images] })
    } catch {
      report(
        t(
          '请选择最多 8 张 JPG、PNG 或 WebP，每张小于 18 MiB。',
          'Use up to 8 JPEG, PNG or WebP images, each under 18 MiB.',
        ),
      )
    } finally {
      wait('')
    }
  }
  async function send(text: string, card = false) {
    text = text.trim()
    if (!text || busy) return
    const intent = parseRequest(text)
    const rawLink = intent.url || text.match(/https?:\/\/[^\s<>"'，。]+/i)?.[0]
    const safeText = text.replace(/https?:\/\/[^\s<>"'，。]+/gi, (x) => x.split(/[?#]/)[0])
    const msg = turn('user', safeText)
    const extra =
      !rawLink &&
      !intent.edit &&
      (!Object.keys(intent).length ||
        (!d.features.trim() &&
          d.name &&
          intent.product &&
          !/^(?:product|商品|产品|name)\s*[:：]/i.test(text)))
        ? followUp(d, text)
        : undefined
    const productUpdated = !!(rawLink || card || extra || intent.product)
    const history = productUpdated ? keepEdits(d, lang).turns : d.turns
    let next = {
      ...d,
      prompt: card ? d.prompt : '',
      link: productUpdated ? '' : d.link,
      turns: [...history, msg],
    }
    report('')
    const ac = new AbortController()
    controller.current = ac
    wait(rawLink ? 'link' : 'chat')
    try {
      if (rawLink || card) {
        if (!available) throw Error('offline')
        const item = inspectListing(rawLink || text)
        if (item.platform !== 'Amazon' || !item.market || !item.sku) throw Error('url')
        const { source, photos } = await amazonPhotos(
          item.market,
          item.sku,
          AbortSignal.any([ac.signal, AbortSignal.timeout(35000)]),
        )
        const brief = briefFromAmazon(source)
        next = {
          ...next,
          name: brief.name,
          features: brief.selling,
          photos,
          sku: item.sku,
          listing: source,
          market: intent.market ?? (d.pickedMarket ? d.market : item.market),
          channel: intent.channel ?? (d.pickedChannel ? d.channel : 'amazon'),
          strategy: intent.strategy ?? (d.pickedSkill ? d.strategy : 'demo'),
          script: [],
          stage: 0,
          instructions: text.replace(/https?:\/\/\S+/gi, '').trim(),
          lastRun: undefined,
          sample: undefined,
          changed: false,
        }
        if (d.mode === 'auto')
          next.turns.push(
            turn(
              'assistant',
              brief.name +
                ' · ' +
                source.bullets.length +
                t(' 条卖点 · ', ' highlights · ') +
                photos.length +
                t(' 张图片', ' photos'),
            ),
          )
      } else if (extra) {
        next = applySettings(next, extra)
      } else if (intent.product?.name) {
        next = {
          ...next,
          name: intent.product.name.slice(0, 120),
          features: intent.product.features
            .slice(0, 8)
            .map((s) => s.slice(0, 240))
            .join('\n'),
          script: [],
          stage: 0,
          sku: '',
          sample: undefined,
          listing: undefined,
          photos: d.name ? [] : d.photos,
          changed: false,
          instructions: '',
          lastRun: undefined,
        }
      }
      const settings: Partial<SessionData> = {}
      if (intent.market) settings.market = intent.market
      if (intent.strategy) settings.strategy = intent.strategy
      if (intent.channel) settings.channel = intent.channel
      next = applySettings(next, settings)
      const reply = cardReply(next, lang, text, intent, productUpdated, useModel)
      if (reply || (card && d.mode === 'auto')) {
        commit(reply ?? next)
        return
      }
      if (!valid(next)) {
        next.turns.push(
          turn(
            'assistant',
            next.name
              ? t(
                  '商品是「' + next.name + '」。请再发一到八条卖点，多条用逗号或换行分开。',
                  'What should we highlight about ' +
                    next.name +
                    '? Send one to eight features separated by commas or line breaks.',
                )
              : t(
                  '还需要商品名称和卖点。可以粘贴亚马逊商品链接，也可点击「商品资料」填写。',
                  'I need a product name and a selling point. Paste an Amazon listing or fill in Product details.',
                ),
          ),
        )
      } else if (intent.edit && scripted(next)) {
        const script = next.script.map((s, i) =>
          i === intent.edit!.index ? intent.edit!.text.slice(0, 180) : s,
        )
        next = { ...next, script, lastRun: undefined, stage: 2 }
        next.turns.push(
          turn(
            'assistant',
            t('只更新了镜头 ', 'Updated only shot ') + (intent.edit.index + 1) + t('。', '.'),
            script,
          ),
        )
      } else if (ai && useModel && !rawLink) {
        const body = {
          ...toolInput(next, lang),
          instructions: text,
          history: d.turns
            .slice(-12)
            .map(({ role, text }) => ({ role, text: text.slice(0, 1200) })),
        }
        const { images, assetIds, sku, videoModel, resolution, seconds, ...clean } = body
        const response = await fetch('/api/conversation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...clean, textModel }),
          signal: AbortSignal.any([ac.signal, AbortSignal.timeout(50000)]),
        })
        if (!response.ok) throw Error('model')
        const answer = await response.json()
        if (answer.script.length === 4)
          next = {
            ...keepEdits(next, lang),
            script: answer.script,
            lastRun: undefined,
            stage: 2,
            changed: false,
          }
        next.turns.push(
          turn('assistant', answer.reply, answer.script.length ? answer.script : undefined),
        )
      } else if (
        /(?:focus on|lead with|突出|主打|强调)\s*(?:feature|第)?\s*[123一二三]/i.test(text)
      ) {
        next = prepared({ ...next, instructions: text }, lang)
      } else if (intent.shorter && scripted(next)) {
        const script = next.script.map((s) => s.split(/(?<=[.!?。！？])\s+|\s+[—–·]\s+/)[0].trim())
        const same = script.every((s, i) => s === next.script[i])
        if (!same) next = { ...keepEdits(next, lang), script, lastRun: undefined, stage: 2 }
        next.turns.push(
          turn(
            'assistant',
            same
              ? t(
                  '每个镜头已经是短句。你可以说「把第 2 镜头改成 …」。',
                  'These lines are already short. Try “Change shot 2 to …”.',
                )
              : t('已保留各镜头的第一句。', 'I kept the first sentence of each shot.'),
            same ? undefined : script,
          ),
        )
      } else if (
        rawLink ||
        intent.product ||
        !scripted(next) ||
        Object.keys(settings).length ||
        (d.mode === 'auto' && /重写|再来|重新|rework|again|draft|regenerate/i.test(text))
      ) {
        next = prepared(next, lang)
      } else
        next.turns.push(
          turn(
            'assistant',
            t(
              '本地模式可以更换市场、渠道、策略或改一条文案。试试「改成日本市场」或「把第 2 镜头改成 …」。',
              'Local mode can switch market, channel or strategy, or edit one shot. Try “Switch to Japan” or “Change shot 2 to …”.',
            ),
          ),
        )
      commit(next)
    } catch (err) {
      if (!ac.signal.aborted)
        report(
          err instanceof Error && err.message === 'offline'
            ? t('请使用本机服务导入链接。', 'Open the local server to import links.')
            : rawLink || card
              ? t(
                  '未读取到亚马逊商品。请用带 ASIN 的完整链接，或手动填写商品资料。原草稿已保留。',
                  'Could not read this listing. Use a full Amazon link with the ASIN or enter product details. Your draft is unchanged.',
                )
              : t('对话请求失败，草稿已保留。', 'The request failed. Your draft is unchanged.'),
        )
    } finally {
      controller.current = null
      wait('')
    }
  }
  async function refillTest() {
    if (busy) return
    wait('refill')
    try {
      await toolCall(owner, '/test-refill', { confirmed: true })
      await refresh()
    } catch {
      report(t('无法补充测试积分，请稍后重试。', 'Unable to refill test credits. Try again.'))
    } finally {
      wait('')
    }
  }
  function show(sheet: Sheet) {
    if (busy) return
    if (sheet === 'product' || sheet === 'catalog') open()
    dismiss()
    modal(sheet)
    if (['catalog', 'wallet', 'jobs'].includes(sheet)) void refresh()
  }
  async function price(tool: Tool) {
    if (busy) return
    show(tool)
    if (!valid(d) || (tool === 'video' && !scripted(d))) return
    wait('quote')
    try {
      showPrice(
        await toolCall<Quote>(owner, '/quote', {
          tool,
          sessionId: d.id,
          input: toolInput(d, lang),
        }),
      )
    } catch (e) {
      report(
        e instanceof Error && e.message === '409'
          ? t('测试积分不足。', 'Insufficient test credits.')
          : t(
              '暂时无法报价，请检查本机服务后重试。',
              'Quote unavailable. Check the local service and try again.',
            ),
      )
    } finally {
      wait('')
    }
  }
  async function run() {
    if (!quote || busy || !sheet || !(sheet in tools)) return
    wait('run')
    report('')
    try {
      const { run } = await toolCall<{ run: Receipt }>(owner, '/run', {
        quoteId: quote.quoteId,
        confirmed: true,
        simulateFailure: failure,
      })
      const note =
        run.status === 'failed'
          ? t('交接测试失败，积分已退回。', 'Handoff test failed. Credits were refunded.')
          : run.result
      commit({
        ...d,
        lastRun: run.id,
        turns: [
          ...d.turns,
          turn(
            'user',
            label(tools[run.tool]) + ' · ' + quote.cost + t(' 测试积分', ' test credits'),
          ),
          turn('assistant', note, undefined, run.tool),
        ],
      })
      showRun(run)
      dismiss()
      modal('receipt')
      await refresh()
    } catch (e) {
      const code = e instanceof Error ? e.message : ''
      report(
        code === '409'
          ? t('积分不足或报价已失效，请重新报价。', 'Balance or quote changed. Get a fresh quote.')
          : code === '410'
            ? t('报价已过期，请重新报价。', 'Quote expired. Request a new one.')
            : t(
                '未收到回执。可用同一报价重试，或在任务记录中查看。',
                'No receipt. Retry the same quote or check task history.',
              ),
      )
      await refresh()
    } finally {
      wait('')
    }
  }
  const adopt = (s: string[]) => {
    commit({
      ...d,
      stage: 2,
      script: s,
      changed: false,
      lastRun: undefined,
      turns: [
        ...keepEdits(d, lang).turns,
        turn('assistant', t('已应用这版分镜。', 'Applied this storyboard.'), s),
      ],
    })
    dismiss()
    open()
  }
  return {
    d,
    rows,
    loaded,
    loadError,
    error,
    sheet,
    busy,
    account,
    quote,
    receipt,
    useModel,
    textModels,
    textModel,
    ai,
    failure,
    removal,
    t,
    label,
    lang,
    available,
    mode,
    update,
    start,
    sample,
    resume,
    forget,
    remove: (row: Summary) => {
      removeId(row)
      show('remove')
    },
    switchModel,
    accept,
    send,
    advance,
    attach,
    refillTest,
    draft: () => {
      commit(prepared(d, lang))
      dismiss()
      open()
    },
    show,
    showReceipt: (run: Receipt) => {
      showRun(run)
      dismiss()
      modal('receipt')
    },
    refresh,
    price,
    run,
    simulate,
    adopt,
    dismiss,
    stop: () => controller.current?.abort(),
  }
}
export type StudioState = ReturnType<typeof useStudio>
