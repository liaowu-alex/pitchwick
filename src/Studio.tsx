import { MarketPicker, ChannelPicker, Flag } from './MarketPickers.tsx'
import { useEffect, useRef, useState } from 'react'
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Clapperboard,
  ChevronRight,
  SlidersHorizontal,
  ChevronDown,
  History,
  Coins,
  Download,
  ImagePlus,
  Layers3,
  Link2,
  ListChecks,
  LoaderCircle,
  MessagesSquare,
  MessageSquare,
  Package,
  PencilLine,
  Search,
  Send,
  PanelRightClose,
  Sparkles,
  Trash2,
  WandSparkles,
  X,
} from 'lucide-react'
import { demoAssets, catalogue, outlets, type Channel } from './markets.ts'
import type { MarketCode, ProductKey } from './campaigns.ts'
import {
  currentScriptTurn,
  isSamplePreview,
  leadFeatureIndex,
  sampleTarget,
  scripted,
  valid,
  lines,
  tools,
  strategies,
  toolInput,
  type Tool,
  type Sheet,
  type Summary,
} from './studioData.ts'
import type { StudioState as S } from './useStudio.ts'
import { ModelChoices, SkillChoices } from './StudioChoices.tsx'
import { describeVideo } from './studioModels.ts'
import { Picture, Network } from './ProductMedia.tsx'
import { download } from './files.ts'
import { BoardSwitch, CampaignBoard } from './CampaignBoard.tsx'
import './studio.css'
import './board.css'

const showcase: [ProductKey, MarketCode, Channel][] = [
  ['audio', 'US', 'tiktok'],
  ['serum', 'JP', 'amazon'],
  ['jacket', 'GB', 'reels'],
  ['lamp', 'MX', 'shopify'],
  ['fizz', 'US', 'reels'],
]
const toolKeys = Object.keys(tools) as Tool[]
const toolIcons = { strategy: <WandSparkles />, storyboard: <Layers3 />, video: <Send /> }
const stamp = (ms: number, lang: string) =>
  new Date(ms).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
function title(row: Summary, s: S) {
  return row.title || s.t('未命名方案', 'Untitled campaign')
}
function Rows({ s, rows }: { s: S; rows: Summary[] }) {
  return (
    <>
      {rows.map((row) => (
        <div className={'rs-row ' + (s.d.id === row.id ? 'selected' : '')} key={row.id}>
          <button
            className="rs-session"
            title={title(row, s)}
            disabled={!!s.busy}
            onClick={() => s.resume(row.id)}
          >
            {row.mode === 'auto' ? <MessageSquare /> : <Layers3 />}
            <span>{title(row, s)}</span>
          </button>
          <button
            className="rs-bin"
            disabled={!!s.busy}
            aria-label={s.t('删除 ', 'Delete ') + title(row, s)}
            onClick={() => s.remove(row)}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
  )
}
export function Recent({ s }: { s: S }) {
  const { t } = s
  const preview = isSamplePreview(s.d) ? s.d.sample : undefined
  return (
    <div className="rs-recent">
      <button className="rs-section" onClick={() => s.show('history')}>
        <span>{t('我的对话', 'My sessions')}</span>
        <Search />
      </button>
      <Rows s={s} rows={s.rows.slice(0, 5)} />
      {!s.rows.length && (
        <small>
          {preview
            ? t('编辑或回复后自动保存。', 'Edit or reply to save a copy.')
            : t('发一条消息即可保存对话', 'Your chats will appear here.')}
        </small>
      )}
      {s.rows.length > 5 && (
        <button className="mka" onClick={() => s.show('history')}>
          {t('查看全部', 'View all')} ({s.rows.length})
        </button>
      )}
      <div className="rs-section">{t('示例对话', 'Sample chats')}</div>
      {showcase.slice(0, 2).map(([key, m, c]) => (
        <button
          className="rs-session"
          key={key}
          aria-current={preview === key || undefined}
          disabled={!s.loaded || !!s.busy}
          onClick={() => s.sample(key, m, c, true)}
        >
          <span className="rs-mini">
            <Picture a={demoAssets(key)[0]} />
          </span>
          <span>
            {key === 'audio'
              ? t('耳机开场改写', 'Headphone hooks')
              : t('日本美妆推广', 'Beauty in Japan')}
          </span>
        </button>
      ))}
    </div>
  )
}
export function StudioHead({ s }: { s: S }) {
  const { t } = s
  return (
    <>
      <button
        className="rs-ledger"
        aria-label={t('查看测试积分', 'View test credits')}
        onClick={() => s.show('wallet')}
      >
        <Coins />
        {s.account?.balance ?? '–'} <span>{t('测试积分', 'test credits')}</span>
      </button>
      <button
        className="rs-tasks"
        aria-label={t('任务记录', 'Task history')}
        onClick={() => s.show('jobs')}
      >
        <ListChecks />
        <span>{t('任务记录', 'Tasks')}</span>
        {!!s.account?.runs.length && <b>{s.account.runs.length}</b>}
      </button>
    </>
  )
}
function Settings({ s }: { s: S }) {
  const { d } = s
  return (
    <div className="rs-settings">
      <MarketPicker value={d.market} lang={s.lang} onChange={(market) => s.update({ market })} />
      <ChannelPicker
        value={d.channel}
        lang={s.lang}
        onChange={(channel) => s.update({ channel })}
      />
    </div>
  )
}
function AddPhotos({ s, small = false }: { s: S; small?: boolean }) {
  const picker = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={picker}
        hidden
        multiple
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          void s.attach(Array.from(e.currentTarget.files ?? []))
          e.target.value = ''
        }}
      />
      <button
        className="rs-add cb-upload"
        title={s.t('上传图片', 'Add photos')}
        aria-label={s.t('上传图片', 'Add photos')}
        disabled={s.d.photos.length >= 8 || !!s.busy}
        onClick={() => picker.current?.click()}
      >
        <ImagePlus />
        {!small && s.t('上传图片', 'Add photos')}
      </button>
    </>
  )
}
function Photos({ s }: { s: S }) {
  return (
    <div className="rs-photos">
      {s.d.photos.map((a) => (
        <button
          key={a.id}
          onClick={() => s.update({ photos: s.d.photos.filter((x) => x.id !== a.id) })}
          aria-label={s.t('移除 ', 'Remove ') + a.name}
        >
          <Picture a={a} />
          <X />
        </button>
      ))}
    </div>
  )
}
function Product({ s }: { s: S }) {
  const { d, t } = s
  return (
    <div className="rs-form">
      <div className="rs-url">
        <Link2 />
        <input
          type="url"
          aria-label={t('亚马逊链接', 'Amazon listing URL')}
          value={d.link}
          onChange={(e) => s.update({ link: e.target.value })}
          placeholder={t('粘贴完整亚马逊商品链接', 'Paste an Amazon product URL')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) void s.send(d.link, true)
          }}
        />
        <button
          className="mkborder"
          disabled={!d.link.trim() || !!s.busy}
          onClick={() => s.send(d.link, true)}
        >
          {t('提取', 'Extract')}
        </button>
      </div>
      {d.listing && (
        <details className="rs-original">
          <summary>
            {d.sku} · {d.listing.bullets.length}{' '}
            {t('条亚马逊原始卖点', 'original Amazon highlights')}
          </summary>
          <b>{d.listing.title}</b>
          <ul>
            {d.listing.bullets.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      <label>
        {t('商品名', 'Product name')}
        <input
          maxLength={120}
          value={d.name}
          onChange={(e) => s.update({ name: e.target.value })}
          placeholder={t('例如 Riff 无线耳机', 'e.g. Riff Wireless Headphones')}
        />
      </label>
      <label>
        {t('卖点 · 每行一条', 'Selling points · One per line')}
        <textarea
          value={d.features}
          maxLength={1927}
          onChange={(e) => s.update({ features: e.target.value })}
          placeholder={t('写下可核实的产品特点', 'Add verified product features')}
        />
      </label>
      <div className="rs-flex">
        <AddPhotos s={s} />
        <small>{d.photos.length}/8 · JPG, PNG, WebP</small>
      </div>
      {d.photos.length > 0 && <Photos s={s} />}
      <Settings s={s} />
      {d.listing && d.market !== d.listing.market && (
        <small>
          {t(
            '请自行核对目标语言的产品事实。',
            'Check the language of the imported facts for this market.',
          )}
        </small>
      )}
    </div>
  )
}
function Samples({ s }: { s: S }) {
  return (
    <details className="rs-samples">
      <summary>
        <span className="rs-sample-stack" aria-hidden="true">
          {showcase.slice(0, 3).map(([key]) => (
            <span key={key} className="rs-mini">
              <Picture a={demoAssets(key)[0]} />
            </span>
          ))}
        </span>
        {s.t('试用示例商品', 'Try a sample product')}
        <ChevronDown />
      </summary>
      <div className="rs-sample-list">
        {showcase.map(([key, market, channel]) => {
          const { market: m, channel: c } = sampleTarget(market, channel, s.d)
          return (
            <button key={key} className="rs-sample" onClick={() => s.sample(key, m, c)}>
              <Picture a={demoAssets(key)[0]} />
              <span className="rs-flag">
                <Flag market={m} /> {m}
              </span>
              <span className="rs-sample-copy">
                <b>{catalogue[key].brand}</b>
                <span>
                  <Network channel={c} />
                  {outlets[c].name}
                </span>
              </span>
              <span className="rs-open">
                <ArrowUpRight />
              </span>
            </button>
          )
        })}
      </div>
    </details>
  )
}
function SummaryBar({ s }: { s: S }) {
  const { d, t } = s
  return (
    <button className="rs-product" onClick={() => s.show('product')}>
      <span className="rs-mini">{d.photos[0] ? <Picture a={d.photos[0]} /> : <Package />}</span>
      <span>
        <b>{d.name || t('填写商品信息', 'Add product details')}</b>
        <small>
          {d.sku ? d.sku + ' · ' : ''}
          {lines(d.features).length} {t('条已选卖点', 'selected features')} · {d.photos.length}{' '}
          {t('张图片', 'photos')}
        </small>
      </span>
      <PencilLine />
    </button>
  )
}
function ComposerSettings({ s }: { s: S }) {
  const { d, t } = s
  const label = t('设置', 'Settings')
  const controls = [
    { id: 'product', icon: Package, title: t('商品资料', 'Product details'), value: d.name },
    {
      id: 'skills',
      icon: Sparkles,
      title: t('技能', 'Skill'),
      value: s.label(strategies[d.strategy]),
    },
    { id: 'models', icon: Clapperboard, title: t('模型', 'Model'), value: describeVideo(d) },
  ] as const
  return (
    <MenuTrigger>
      <Button
        className="cb-tool"
        aria-label={label}
        aria-description={t('商品、技能和模型', 'Product, skill and model')}
      >
        <SlidersHorizontal aria-hidden />
        <span>{label}</span>
      </Button>
      <Popover className="rs-options" placement="top start" offset={7} containerPadding={10}>
        <Menu className="rs-options-list">
          {controls.map(({ id, icon: Icon, title, value }) => (
            <MenuItem key={id} id={id} textValue={title} onAction={() => s.show(id)}>
              <Icon aria-hidden />
              <span>
                {title}
                {value && <small>{value}</small>}
              </span>
              <ChevronRight aria-hidden />
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

function Composer({ s, active }: { s: S; active: boolean }) {
  const input = useRef<HTMLTextAreaElement>(null)
  const { t, d } = s
  const submit = () => {
    if (d.prompt.trim()) void s.send(d.prompt)
    else input.current?.focus()
  }
  return (
    <div
      className={'rs-composer' + (active ? ' compact' : '')}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault()
          void s.attach([...e.dataTransfer.files])
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
    >
      {d.mode === 'auto' && d.photos.length > 0 && !d.name && <Photos s={s} />}
      <textarea
        ref={input}
        value={d.prompt}
        maxLength={1200}
        rows={active ? 1 : 2}
        aria-label={t('发送消息', 'Message Pitchwick')}
        placeholder={
          d.mode === 'ask'
            ? scripted(d)
              ? t('例如「把第 2 镜头改成 …」', 'Try “Change shot 2 to …”')
              : d.changed
                ? t('发送「重新生成分镜」应用变更', 'Send “Rebuild storyboard” to apply changes')
                : valid(d)
                  ? t(
                      '想怎么调整？例如「主打第 2 条卖点」',
                      'Try “Focus on feature 2” or “Switch to Japan”',
                    )
                  : t(
                      '粘贴亚马逊链接，或输入商品名和卖点…',
                      'Paste an Amazon link or describe your product…',
                    )
            : active
              ? t(
                  '告诉我你想改哪里，例如「把第 2 镜头改成 …」',
                  'Try “Change shot 2 to …” or “Switch to Japan”',
                )
              : t(
                  '粘贴亚马逊链接，或分行输入商品名和卖点…',
                  'Paste an Amazon link, or enter a product name and features on separate lines…',
                )
        }
        onChange={(e) => s.update({ prompt: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
      />
      <div className="cb-tools">
        <AddPhotos s={s} small />
        <Settings s={s} />
        <ComposerSettings s={s} />
        <BoardSwitch s={s} />
        <button
          aria-label={t('发送', 'Send')}
          className="rs-send"
          disabled={!!s.busy || !d.prompt.trim()}
          onClick={submit}
        >
          <ArrowUp />
        </button>
      </div>
    </div>
  )
}
function Script({ script }: { script: string[] }) {
  return (
    <div className="rs-script">
      {script.map((line, i) => (
        <div key={i}>
          <span>{'0' + (i + 1)}</span>
          <div>{line}</div>
        </div>
      ))}
    </div>
  )
}
function Conversation({ s, current = -1 }: { s: S; current?: number }) {
  const { d, t } = s
  return (
    <>
      {d.turns.map((x, i) => (
        <div
          key={d.id + ':' + i + ':' + x.at}
          className={'rs-msg ' + x.role}
          role="group"
          aria-label={x.role === 'assistant' ? t('创作助手', 'Assistant') : t('你', 'You')}
        >
          <div>
            <div className="rs-text">{x.text}</div>
            {!!x.script?.length &&
              (i !== current ? (
                <details className="cb-version">
                  <summary>
                    <ChevronRight aria-hidden />
                    {t('查看当时的分镜', 'View this version')}
                  </summary>
                  <Script script={x.script} />
                </details>
              ) : (
                <Script script={x.script} />
              ))}
          </div>
        </div>
      ))}
    </>
  )
}

function BoardChat({ s }: { s: S }) {
  const { d, t } = s
  const log = useRef<HTMLDivElement>(null)
  const [expanded, expand] = useState(false)
  const last = d.turns.at(-1)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [last, d.id, expanded])
  useEffect(() => expand(false), [d.id, d.stage])
  const canEdit = scripted(d)
  const asks = [
    t(
      '粘贴亚马逊链接，或分行输入商品名和卖点。',
      'Paste an Amazon link or list the product name and features on separate lines.',
    ),
    t(
      '在这里试试不同的创作方向，左边的卡片会同步更新。',
      'Try a different skill or highlight another feature. The strategy updates alongside our chat.',
    ),
    t(
      '想改哪一个镜头？直接告诉我，比如「把第 2 镜头改成 …」。',
      'Which shot would you like to change? Try “Change shot 2 to …”.',
    ),
    t(
      '核对分镜和交接参数。确认报价前不会扣除测试积分。',
      'Check the shots and handoff settings. Test credits are spent only after you confirm a quote.',
    ),
  ]
  const leadChoice = leadFeatureIndex(d) === 1 ? 1 : 2
  const suggestion = canEdit
    ? t('把第 2 镜头改成 ', 'Change shot 2 to ')
    : lines(d.features).length > 1
      ? t('主打第 ' + leadChoice + ' 条卖点', 'Focus on feature ' + leadChoice)
      : t('改成使用演示', 'Use a product demo')
  function suggest(text: string) {
    if (!d.prompt.trim()) s.update({ prompt: text })
    const el = log.current?.closest('aside')?.querySelector('textarea')
    el?.focus()
    requestAnimationFrame(() => el?.setSelectionRange(el.value.length, el.value.length))
  }
  return (
    <aside
      className={'cb-chat' + (expanded ? ' cb-chat-open' : '')}
      aria-label={t('创作助手', 'Campaign assistant')}
    >
      <header className="cb-inline cb-chat-head">
        <div>
          <h2>{t('创作助手', 'Assistant')}</h2>
          <button className="rs-text-model" aria-haspopup="dialog" onClick={() => s.show('models')}>
            <span>{s.useModel ? s.textModel : t('本地规划助手', 'Local planner')}</span>
            <ChevronDown />
          </button>
        </div>
        <button
          className="cb-history"
          title={t('我的对话', 'My sessions')}
          aria-label={t('我的对话', 'My sessions')}
          onClick={() => s.show('history')}
        >
          <History />
        </button>
        <button
          className="cb-resize"
          aria-expanded={expanded}
          aria-controls="cb-log"
          onClick={() => expand(!expanded)}
        >
          <MessagesSquare />
          {expanded ? t('收起', 'Collapse') : t('对话', 'Chat')}
        </button>
        <button
          className="cb-close"
          title={t('返回自动对话', 'Return to auto chat')}
          aria-label={t('返回自动对话', 'Return to auto chat')}
          onClick={() => s.mode('auto')}
        >
          <PanelRightClose />
        </button>
      </header>
      <div
        id="cb-log"
        className="rs-log"
        role="log"
        aria-label={t('对话记录', 'Conversation')}
        ref={log}
      >
        {!d.turns.length && (
          <div className="cb-greeting">
            <h3>
              {valid(d)
                ? t('聊聊这款商品', 'Let’s plan the campaign')
                : t('想推广什么商品？', 'What are we selling?')}
            </h3>
            <p>{valid(d) && d.stage === 0 ? asks[1] : asks[d.stage]}</p>
          </div>
        )}
        <Conversation s={s} />
        {valid(d) ? (
          <div className="cb-prompts">
            <button onClick={() => suggest(suggestion)}>
              <PencilLine />
              {canEdit ? t('改写一个镜头', 'Rewrite a shot') : suggestion}
            </button>
            <button onClick={() => s.show('skills')}>
              <WandSparkles />
              {t('探索其他技能', 'Explore skills')}
            </button>
          </div>
        ) : (
          <div className="cb-prompts">
            <button
              onClick={(e) => e.currentTarget.closest('aside')?.querySelector('textarea')?.focus()}
            >
              <Link2 />
              {t('粘贴亚马逊链接', 'Paste an Amazon link')}
            </button>
            <button onClick={() => s.show('product')}>
              <Package />
              {t('手动添加商品', 'Enter product details')}
            </button>
          </div>
        )}
      </div>
      {last?.role === 'assistant' && !expanded && (
        <button className="cb-reply" onClick={() => expand(true)} aria-controls="cb-log">
          <span aria-live="polite">{last.text}</span>
          <ChevronDown />
        </button>
      )}
      <div className="cb-dock">
        {s.useModel && (
          <small>
            {t(
              '对话将发送给服务商，可能产生费用。',
              'Text is sent to your provider. Fees may apply.',
            )}
          </small>
        )}
        <Composer s={s} active />
      </div>
    </aside>
  )
}
function Chat({ s }: { s: S }) {
  const { t, d } = s
  const log = useRef<HTMLDivElement>(null)
  const active = !!(d.turns.length || d.name || d.script.length)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [d.turns.length, d.id, d.changed, d.script])
  if (!active)
    return (
      <>
        <Composer s={s} active={false} />
        <div className="rs-caption">
          <button className="rs-text-model" aria-haspopup="dialog" onClick={() => s.show('models')}>
            {s.useModel ? s.textModel : t('本地规划助手', 'Local planner')}
            <ChevronDown />
          </button>
          <span>
            {s.useModel
              ? t('外部对话模型可能收费。', 'Provider fees may apply.')
              : t('规划分镜不扣积分。', 'Planning uses no credits.')}
          </span>
        </div>
        <Samples s={s} />
      </>
    )
  const current = currentScriptTurn(d)
  const showLast = scripted(d) && current < 0
  return (
    <div className="rs-thread">
      <div className="rs-flex">
        <SummaryBar s={s} />
        <span className="mkpush" />
        <small>
          <button className="rs-text-model" aria-haspopup="dialog" onClick={() => s.show('models')}>
            {s.useModel ? s.textModel : t('本地规划助手', 'Local planner')}
            <ChevronDown />
          </button>
        </small>
      </div>
      <div className="rs-log" role="log" ref={log} aria-label={t('对话记录', 'Conversation')}>
        <Conversation s={s} current={current} />
        {showLast && (
          <>
            <b>{t('当前卡片版本', 'Current card edits')}</b>
            <Script script={d.script} />
          </>
        )}
        {scripted(d) ? (
          <div className="rs-flex rs-choices">
            <button
              className="mkborder"
              onClick={() => {
                s.mode('ask', true)
              }}
            >
              <PencilLine />
              {t('编辑分镜卡片', 'Edit cards')}
            </button>
            <button className="mkcta" onClick={() => s.price('video')}>
              <Send />
              {t('查看交接报价', 'Review handoff cost')}
            </button>
          </div>
        ) : valid(d) ? (
          <button className="mkcta" onClick={() => s.draft()}>
            <Sparkles />
            {t('按当前设置规划', 'Draft from current settings')}
          </button>
        ) : (
          <button className="mkborder" onClick={() => s.show('product')}>
            <Package />
            {t('补充商品资料', 'Add product details')}
          </button>
        )}
      </div>
      <Composer s={s} active />
    </div>
  )
}
export function Studio({ s }: { s: S }) {
  const { t, d } = s
  const active = !!(d.mode === 'auto' && (d.turns.length || d.name || d.script.length))
  if (!s.loaded)
    return (
      <div className="rs-caption">
        <LoaderCircle className="rs-spin" />
      </div>
    )
  return (
    <div inert={!!s.busy} className={'rs-studio ' + (active ? 'talking' : d.mode)}>
      {s.loadError && (
        <div role="alert">
          {t(
            '无法保存本机对话。请保持页面打开。',
            'Local chat storage is unavailable. Keep this page open.',
          )}
        </div>
      )}
      {d.mode === 'ask' ? (
        <CampaignBoard s={s}>
          <BoardChat s={s} />
        </CampaignBoard>
      ) : (
        <>
          {!active && (
            <div className="rs-intro">
              <h1>{t('今天想推广什么商品？', 'What are we selling today?')}</h1>
              <p>
                {t(
                  '告诉我商品信息，我会起草四个镜头。',
                  'I’ll turn your product details into a four-shot storyboard.',
                )}
              </p>
            </div>
          )}
          <Chat s={s} />
        </>
      )}
    </div>
  )
}
function AccountSheet({ s }: { s: S }) {
  const { t, account, sheet, label } = s
  if (!account)
    return (
      <div className="rs-empty">
        <p>
          {t(
            '积分和任务记录需要打开本机服务。',
            'Run the local server for test credits and task history.',
          )}
        </p>
        <button className="mkborder" onClick={s.refresh}>
          {t('重新连接', 'Reconnect')}
        </button>
      </div>
    )
  if (sheet === 'jobs')
    return (
      <>
        {!account.runs.length && (
          <p>
            {t(
              '还没有工具调用。确认报价后，测试记录会出现在这里。',
              'No tool calls yet. Confirm a quote to add a test run here.',
            )}
          </p>
        )}
        {account.runs.map((run) => (
          <button key={run.id} className="rs-job" onClick={() => s.showReceipt(run)}>
            {toolIcons[run.tool]}
            <span>
              <b>{run.title}</b>
              <small>
                {label(tools[run.tool])} · {stamp(run.at, s.lang)}
              </small>
            </span>
            <span className="mkpush" />
            <span>{run.status === 'failed' ? t('已退回', 'Refunded') : '−' + run.cost}</span>
            <ArrowUpRight />
          </button>
        ))}
        <button className="mkborder" onClick={() => s.show('catalog')}>
          {t('查看工具', 'Browse tools')}
        </button>
      </>
    )
  return (
    <>
      <div className="rs-balance">
        <Coins />
        <strong>{account.balance}</strong>
        {t('可用测试积分', 'test credits available')}
      </div>
      <p>
        {t(
          '首次进入赠送 100 积分。对话规划和卡片编辑免费。测试积分只用于本机工具调试，不涉及付款。',
          'Start with 100 credits. Planning and card edits are free. Test credits have no monetary value.',
        )}
      </p>
      <button className="mkborder" onClick={() => s.show('catalog')}>
        {t('查看工具价格', 'View tool prices')}
      </button>
      {account.balance < 100 && (
        <button className="mka" onClick={s.refillTest}>
          {t('免费补充至 100 测试积分', 'Refill to 100 test credits for free')}
        </button>
      )}
      <b>{t('积分明细', 'Credit activity')}</b>
      {account.ledger.map((row) => (
        <div key={row.id} className="rs-job">
          <span>
            <b>
              {row.reason === 'test-refill'
                ? t('测试积分补充', 'Test refill')
                : row.reason === 'welcome'
                  ? t('初始赠送', 'Welcome credits')
                  : row.reason === 'refund'
                    ? t('失败退回', 'Failed task refund')
                    : tools[row.reason as Tool]
                      ? label(tools[row.reason as Tool])
                      : row.reason}
            </b>
            <small>{stamp(row.at, s.lang)}</small>
          </span>
          <span className="mkpush" />
          <strong>
            {row.delta > 0 ? '+' : ''}
            {row.delta}
          </strong>
          <span>
            <small>
              {t('余额 ', 'Balance ')}
              {row.balance}
            </small>
          </span>
        </div>
      ))}
    </>
  )
}
function Catalog({ s }: { s: S }) {
  const { t, label } = s
  return (
    <>
      <p>
        {t(
          '先准备商品，再选择工具。下方价格来自本机服务。',
          'Start with a product and choose a tool. Prices come from the local service.',
        )}
      </p>
      <button className="rs-job" onClick={() => s.show('product')}>
        <Link2 />
        <span>
          <b>{t('商品提取', 'Amazon import')}</b>
          <small>{t('标题、卖点和商品图片', 'Title, selling points and photos')}</small>
        </span>
        <span className="mkpush" />
        {t('免费', 'Free')}
        <ArrowRight />
      </button>
      {toolKeys.map((key, i) => (
        <button key={key} className="rs-job" onClick={() => s.price(key)}>
          {toolIcons[key]}
          <span>
            <b>{label(tools[key])}</b>
            <small>
              {
                [
                  t('商品卖点与渠道建议', 'Lead feature and channel advice'),
                  t('可应用到卡片的 4 个镜头', 'Four editable shot directions'),
                  t('仅校验参数并返回测试回执', 'Validate inputs and return a test receipt'),
                ][i]
              }
            </small>
          </span>
          <span className="mkpush" />
          <Coins />
          {s.account?.tools.find((x) => x.key === key)?.cost ?? '–'}
          <ArrowRight />
        </button>
      ))}
      <button className="mka" onClick={() => s.show('wallet')}>
        {t('查看测试积分', 'View test credits')}
        <ArrowRight />
      </button>
    </>
  )
}
function ToolQuote({ s, tool }: { s: S; tool: Tool }) {
  const { t, d, quote } = s
  if (!valid(d))
    return (
      <>
        <p>
          {t(
            '请先添加商品名和卖点，或选择一件示例商品。',
            'Add a product name and selling point, or choose a sample.',
          )}
        </p>
        <button className="mkcta" onClick={() => s.show('product')}>
          {t('商品资料', 'Add product details')}
        </button>
        <button className="mkborder" onClick={() => s.sample('audio', 'US', 'tiktok')}>
          {t('试用耳机示例', 'Try headphone sample')}
        </button>
      </>
    )
  if (tool === 'video' && !scripted(d))
    return (
      <>
        <p>
          {t(
            '请先完成脚本，检查待交接的四个镜头。',
            'Prepare a four-shot script before testing the handoff.',
          )}
        </p>
        <button className="mkcta" onClick={() => s.draft()}>
          {t('查看分镜', 'Prepare storyboard')}
        </button>
      </>
    )
  return (
    <>
      <SummaryBar s={s} />
      {tool === 'video' && (
        <strong>
          {describeVideo(d)} · {outlets[d.channel].ratio}
        </strong>
      )}
      {tool === 'video' && (
        <p>
          {t(
            '本次会验证参数并返回任务回执。图片仅传递编号和数量，不会生成视频。',
            'This test validates the brief and returns a task receipt. It sends photo IDs and a count, with no video rendering.',
          )}
        </p>
      )}
      <details className="rs-payload">
        <summary>
          {t('查看工具输入', 'Inspect tool input')} · {tool}
        </summary>
        <pre>{JSON.stringify({ tool, sessionId: d.id, input: toolInput(d, s.lang) }, null, 2)}</pre>
        <button
          className="mka"
          onClick={() =>
            download(
              new Blob(
                [JSON.stringify({ tool, sessionId: d.id, input: toolInput(d, s.lang) }, null, 2)],
                { type: 'application/json' },
              ),
              'pitchwick-' + tool + '-input.json',
            )
          }
        >
          <Download />
          {t('下载工具请求 JSON', 'Download request JSON')}
        </button>
      </details>
      {quote ? (
        <>
          <div className="rs-quote">
            <div>
              {t('可用测试积分', 'Available credits')}
              <b>{quote.balance}</b>
            </div>
            <div>
              {t('本次消耗', 'Cost of this test')}
              <b>−{quote.cost}</b>
            </div>
            <div>
              {t('完成后剩余', 'Balance after success')}
              <b>{quote.balance - quote.cost}</b>
            </div>
          </div>
          {tool === 'video' && (
            <label className="rs-flex">
              <input
                type="checkbox"
                checked={s.failure}
                onChange={(e) => s.simulate(e.target.checked)}
              />
              {t('模拟失败，检查积分退回', 'Simulate failure and refund')}
            </label>
          )}
          <button
            className="mkcta"
            disabled={!!s.busy || quote.balance < quote.cost}
            onClick={() => s.run()}
          >
            {t('确认测试 · ', 'Confirm test · ')}
            {quote.cost}
            {t(' 积分', ' credits')}
            <ArrowRight />
          </button>
        </>
      ) : null}
      {s.error && (
        <>
          <button className="mkborder" onClick={() => s.price(tool)}>
            {t('重新报价', 'Get a new quote')}
          </button>
          <button className="mka" onClick={() => s.show('wallet')}>
            {t('查看积分', 'View credits')}
          </button>
        </>
      )}
    </>
  )
}
function Feedback({ s }: { s: S }) {
  if (s.busy)
    return (
      <div className="rs-status" role="status">
        <LoaderCircle className="rs-spin" />
        {s.busy === 'link'
          ? s.t('正在读取亚马逊商品资料…', 'Reading the Amazon listing…')
          : s.busy === 'quote'
            ? s.t('正在获取报价…', 'Getting a quote…')
            : s.t('处理中…', 'Working…')}
        {['link', 'chat'].includes(s.busy) && (
          <button className="mka" onClick={s.stop}>
            {s.t('取消', 'Cancel')}
          </button>
        )}
      </div>
    )
  if (s.error)
    return (
      <div className="rs-status" role="alert">
        {s.error}
        <button aria-label={s.t('关闭', 'Dismiss')} onClick={() => s.dismiss()}>
          <X />
        </button>
      </div>
    )
  return null
}
export function StudioDialog({ s }: { s: S }) {
  const { sheet, t, d, receipt } = s
  const [q, search] = useState('')
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!sheet) return
    search('')
    const el = ref.current!
    if (!el.open) el.showModal()
    el.scrollTop = 0
    return () => el.close()
  }, [sheet])
  if (!sheet)
    return (
      <div className="rs-notify">
        <Feedback s={s} />
      </div>
    )
  const titles: Record<Sheet, string> = {
    skills: t('选择创作技能', 'Choose a skill'),
    models: t('模型设置', 'Model settings'),
    wallet: t('测试积分', 'Test credits'),
    catalog: t('工具箱', 'Tools'),
    jobs: t('任务记录', 'Task history'),
    product: t('商品资料', 'Product details'),
    history: t('我的对话', 'My sessions'),
    receipt: t('任务回执', 'Task receipt'),
    remove: t('删除对话？', 'Delete chat?'),
    strategy: s.label(tools.strategy),
    storyboard: s.label(tools.storyboard),
    video: s.label(tools.video),
  }
  const results = s.rows.filter((row) =>
    title(row, s).toLowerCase().includes(q.toLowerCase().trim()),
  )
  return (
    <dialog
      ref={ref}
      className="rs-dialog"
      aria-labelledby="rs-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!s.busy) s.dismiss()
      }}
    >
      <div className="rs-flex">
        <h2 id="rs-title">{titles[sheet]}</h2>
        <span className="mkpush" />
        <button
          className="rs-x"
          aria-label={t('关闭', 'Close')}
          disabled={!!s.busy}
          onClick={s.dismiss}
        >
          <X />
        </button>
      </div>
      <div className="rs-stack" inert={!!s.busy}>
        {sheet === 'skills' && <SkillChoices s={s} closeAfterPick />}
        {sheet === 'models' && <ModelChoices s={s} />}
        {sheet === 'product' && (
          <>
            <Product s={s} />
            <button
              className="mkcta"
              disabled={!valid(d) || !!d.link.trim()}
              onClick={() => {
                if (d.mode === 'auto' && (!scripted(d) || d.changed)) s.draft()
                else s.dismiss()
              }}
            >
              {d.mode === 'auto' && !scripted(d)
                ? t('准备分镜', 'Prepare storyboard')
                : t('完成', 'Done')}
              <ArrowRight />
            </button>
          </>
        )}
        {sheet === 'history' && (
          <>
            <input
              type="search"
              aria-label={t('搜索对话', 'Search chats')}
              placeholder={t('按名称搜索', 'Search by title')}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <Rows s={s} rows={results} />
            {!results.length && <p>{t('没有匹配的对话', 'No matching chats')}</p>}
          </>
        )}
        {sheet === 'remove' && s.removal && (
          <>
            <p>{title(s.removal, s)}</p>
            <small>
              {t(
                '将删除本机对话和草稿，积分明细和任务回执会保留。',
                'This removes the local chat and draft. Credit activity and task receipts will remain.',
              )}
            </small>
            <div className="rs-flex">
              <button className="mkborder" onClick={s.dismiss}>
                {t('取消', 'Cancel')}
              </button>
              <button className="mkcta" onClick={s.forget}>
                {t('删除', 'Delete')}
              </button>
            </div>
          </>
        )}
        {sheet === 'catalog' && <Catalog s={s} />}
        {(sheet === 'wallet' || sheet === 'jobs') && <AccountSheet s={s} />}
        {toolKeys.includes(sheet as Tool) && <ToolQuote s={s} tool={sheet as Tool} />}
        {sheet === 'receipt' && receipt && (
          <>
            <small>
              {s.label(tools[receipt.tool])} · {stamp(receipt.at, s.lang)}
            </small>
            <div className="rs-result">{receipt.result}</div>
            <small>
              {t('任务编号', 'Task ID')} · {receipt.id}
            </small>
            <b>
              {receipt.status === 'failed'
                ? t('失败已退回 ', 'Refunded ') + receipt.cost
                : t('测试消耗 ', 'Test cost ') + receipt.cost}{' '}
              · {t('余额 ', 'Balance ')}
              {s.account?.balance ?? '–'}
            </b>
            {receipt.tool === 'storyboard' &&
              receipt.status === 'completed' &&
              receipt.sessionId === d.id &&
              receipt.id === d.lastRun && (
                <button className="mkcta" onClick={() => s.adopt(receipt.result.split('\n'))}>
                  {t('应用这版分镜', 'Use these shots')}
                </button>
              )}
            {s.rows.some((r) => r.id === receipt.sessionId) && (
              <button className="mkborder" onClick={() => s.resume(receipt.sessionId)}>
                {t('返回对话', 'Open chat')}
              </button>
            )}
            <button className="mka" onClick={() => s.show('wallet')}>
              {t('查看积分明细', 'View credit activity')}
            </button>
          </>
        )}
      </div>
      <Feedback s={s} />
      <div className="rx-layer" />
    </dialog>
  )
}
