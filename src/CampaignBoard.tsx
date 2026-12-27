import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Expand,
  ImagePlus,
  Images,
  ListChecks,
  Package,
  PencilLine,
  Send,
  SlidersHorizontal,
  WandSparkles,
  X,
} from 'lucide-react'
import { Flag } from './MarketPickers.tsx'
import { Network, Picture } from './ProductMedia.tsx'
import { outlets, regions } from './markets.ts'
import { canOpenStep, previewBrief, shotFlow } from './board.ts'
import { skillDescription } from './adPlan.ts'
import { describeVideo } from './studioModels.ts'
import {
  isSamplePreview,
  leadFeatureIndex,
  lines,
  plan,
  scripted,
  strategies,
  turn,
  valid,
  type SessionData,
} from './studioData.ts'
import type { StudioState as S } from './useStudio.ts'

const stepIcons = [Package, WandSparkles, Clapperboard, ListChecks]
function names(s: S) {
  return [
    s.t('商品', 'Product'),
    s.t('策略', 'Strategy'),
    s.t('分镜', 'Storyboard'),
    s.t('复核', 'Review'),
  ]
}

export function BoardSwitch({ s }: { s: S }) {
  const { d, t } = s
  const on = d.mode === 'ask'
  return (
    <div className="cb-switches">
      <div className="cb-modes" role="group" aria-label={t('创作模式', 'Creation mode')}>
        <button
          type="button"
          aria-pressed={!on}
          title={t('在对话中自动规划分镜', 'Plan the storyboard in chat')}
          onClick={() => s.mode('auto')}
        >
          {t('自动', 'Auto')}
        </button>
        <button
          type="button"
          aria-pressed={on}
          title={t('逐步核对四步卡片', 'Review the campaign in four steps')}
          onClick={() => s.mode('ask')}
        >
          {t('卡片', 'Cards')}
        </button>
      </div>
      {on && (
        <div className="cb-step-icons" role="group" aria-label={t('创作步骤', 'Campaign steps')}>
          {stepIcons.map((Icon, i) => {
            const label = i + 1 + ' · ' + names(s)[i]
            return (
              <button
                key={i}
                type="button"
                aria-label={label}
                title={label}
                disabled={!canOpenStep(d, i)}
                aria-current={d.stage === i ? 'step' : undefined}
                onClick={() => {
                  if (i !== d.stage) s.advance(i)
                }}
              >
                <Icon />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Destination({ d, s }: { d: SessionData; s: S }) {
  return (
    <div className="cb-destination">
      <span>
        <Flag market={d.market} />
        {regions[d.market][s.lang]}
      </span>
      <span>
        <Network channel={d.channel} />
        {outlets[d.channel].name}
      </span>
    </div>
  )
}

function Gallery({ d, s }: { d: SessionData; s: S }) {
  const { t } = s
  const [selected, pick] = useState(0)
  const lightbox = useRef<HTMLDialogElement>(null)
  const current = Math.min(selected, d.photos.length - 1)
  const photos = d.photos
  const shift = (step: number) => pick((current + step + photos.length) % photos.length)
  if (!photos.length)
    return (
      <button className="cb-noimage" onClick={() => s.show('product')}>
        <ImagePlus />
        {t('添加图片', 'Add photos')}
      </button>
    )
  const visible = [0, 1, 2].slice(0, photos.length)
  return (
    <>
      <div className={'cb-collage cb-count-' + visible.length}>
        {visible.map((i) => (
          <button
            key={photos[i].id}
            className="cb-frame"
            onClick={() => {
              pick(i)
              lightbox.current?.showModal()
            }}
            aria-label={t('查看图片 ', 'View photo ') + (i + 1)}
          >
            <Picture a={photos[i]} />
            {i === 0 && (
              <>
                <span className="cb-photo-count">
                  <Images />
                  {photos.length}
                </span>
                <Expand className="cb-expand" />
              </>
            )}
            {i === 2 && photos.length > 3 && <span className="cb-more">+{photos.length - 3}</span>}
          </button>
        ))}
      </div>
      <dialog
        className="cb-lightbox"
        ref={lightbox}
        aria-label={t('商品图片', 'Product photos')}
        onClick={(e) => {
          if (e.target === lightbox.current) lightbox.current.close()
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') shift(-1)
          if (e.key === 'ArrowRight') shift(1)
        }}
      >
        <div>
          <div className="cb-inline">
            <b>{t('商品图片', 'Product photos')}</b>
            <span>
              {current + 1} / {photos.length}
            </span>
            <button
              className="mkpush-x"
              aria-label={t('关闭', 'Close')}
              onClick={() => lightbox.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="cb-large">
            <Picture a={photos[current]} />
          </div>
          {photos.length > 1 && (
            <div className="cb-inline cb-pages">
              <button aria-label={t('上一张', 'Previous photo')} onClick={() => shift(-1)}>
                <ChevronLeft />
              </button>
              {photos.map((photo, i) => (
                <button
                  key={photo.id}
                  aria-pressed={i === current}
                  aria-label={t('图片 ', 'Photo ') + (i + 1)}
                  className="cb-frame"
                  onClick={() => pick(i)}
                >
                  <Picture a={photo} />
                </button>
              ))}
              <button aria-label={t('下一张', 'Next photo')} onClick={() => shift(1)}>
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  )
}

function ProductCard({ s, d, isPreview }: { s: S; d: SessionData; isPreview: boolean }) {
  const { t } = s
  const points = lines(d.features)
  const lead = leadFeatureIndex(d)
  return (
    <section className="cb-panel cb-product">
      <Gallery s={s} d={d} />
      <div className="cb-facts">
        <Destination s={s} d={d} />
        <h2>{d.name || t('请补充商品名', 'Add a product name')}</h2>
        {d.listing && <small>Amazon · {d.listing.asin}</small>}
        <h3>{t('商品卖点', 'Selling points')}</h3>
        {points.length ? (
          <ul>
            {points.map((p, i) => (
              <li key={i}>
                <span>{p}</span>
                {i === lead && points.length > 1 && (
                  <span className="cb-lead">{t('主推', 'Lead')}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>{t('在右侧对话中添加一条卖点。', 'Tell me one feature to highlight in chat.')}</p>
        )}
        {d.listing && (
          <details className="rs-original">
            <summary>{t('查看亚马逊原文', 'Check original listing')}</summary>
            <b>{d.listing.title}</b>
            {d.listing.bullets.map((item, i) => (
              <p key={i}>{item}</p>
            ))}
          </details>
        )}
        {!isPreview && (
          <button className="cb-inline-action" onClick={() => s.show('product')}>
            <PencilLine />
            {t('编辑商品', 'Edit product')}
          </button>
        )}
      </div>
    </section>
  )
}

function Flow({ d, s }: { d: SessionData; s: S }) {
  return (
    <ol className="cb-flow" aria-label={s.t('建议镜头流程', 'Suggested shot sequence')}>
      {shotFlow(d, s.lang).map(({ title, start, end }, i) => (
        <li key={i}>
          <span>0{i + 1}</span>
          <b>{title}</b>
          <small>
            {start}–{end}s
          </small>
        </li>
      ))}
    </ol>
  )
}

function Direction({ s, d }: { s: S; d: SessionData }) {
  const { t } = s
  return (
    <section className="cb-panel cb-direction">
      <div className="cb-inline">
        <h2>{t('创作策略', 'Creative direction')}</h2>
        <button className="cb-skill" onClick={() => s.show('skills')} aria-haspopup="dialog">
          <WandSparkles />
          {s.label(strategies[d.strategy])}
          <ChevronRight />
        </button>
      </div>
      <p>
        {skillDescription(d.strategy, s.lang)}{' '}
        {d.stage === 1 && (!d.script.length || d.changed) && (
          <>
            {t('第二镜突出「', 'Use shot 2 to highlight “')}
            <strong>{lines(d.features)[leadFeatureIndex(d)]}</strong>
            {t('」。', '”.')}
          </>
        )}
      </p>
      <Flow s={s} d={d} />
      <div className="cb-inline cb-video">
        <button onClick={() => s.show('models')} aria-haspopup="dialog">
          <Clapperboard />
          {describeVideo(d)}
          <ChevronRight />
        </button>
        <span>
          {outlets[d.channel].ratio} · {outlets[d.channel][s.lang]}
        </span>
      </div>
    </section>
  )
}

function StrategyCard({ s }: { s: S }) {
  const { t, d } = s
  const proposal = !d.changed && d.script.length ? d.script : plan(d, s.lang).script
  return (
    <>
      <Direction s={s} d={d} />
      <section className="cb-panel cb-notes">
        <h2>
          {!d.changed && d.script.length
            ? t('当前开场镜头', 'Current opening shots')
            : t('开场与主推卖点', 'Opening & lead feature')}
        </h2>
        <blockquote>{proposal[0]}</blockquote>
        <p>{proposal[1]}</p>
        <details className="cb-note-field">
          <summary>
            <ChevronRight aria-hidden />
            {t('创作要求（可选）', 'Creative notes (optional)')}
            {d.instructions.trim() && <span>{d.instructions}</span>}
          </summary>
          <textarea
            aria-label={t('创作要求（可选）', 'Creative notes (optional)')}
            rows={2}
            maxLength={1200}
            value={d.instructions}
            placeholder={t('例如，主打第 2 条卖点', 'e.g. Lead with feature 2')}
            onChange={(e) => s.update({ instructions: e.target.value })}
          />
        </details>
      </section>
    </>
  )
}

function StoryCards({ s, review }: { s: S; review: boolean }) {
  const { t, d } = s
  return (
    <section
      className={review ? 'cb-shots cb-overview' : 'cb-shots'}
      aria-label={t('四个镜头', 'Four shots')}
    >
      {shotFlow(d, s.lang).map(({ title, start, end }, i) => {
        const photo = d.photos.length ? d.photos[i % d.photos.length] : undefined
        return (
          <article className="cb-panel cb-shot" key={i}>
            {photo && (
              <div className="cb-frame">
                <Picture a={photo} />
              </div>
            )}
            <div>
              <div className="cb-inline">
                <b>0{i + 1}</b>
                <h3>{title}</h3>
                <small>
                  {start}–{end}s
                </small>
              </div>
              {review ? (
                <p>{d.script[i]}</p>
              ) : (
                <textarea
                  aria-label={t('镜头 ', 'Shot ') + (i + 1)}
                  maxLength={180}
                  rows={2}
                  value={d.script[i] ?? ''}
                  onChange={(e) =>
                    s.update({ script: d.script.map((v, j) => (i === j ? e.target.value : v)) })
                  }
                />
              )}
            </div>
          </article>
        )
      })}
    </section>
  )
}

function Handoff({ s }: { s: S }) {
  const { t, d } = s
  return (
    <section className="cb-panel cb-review">
      <div className="cb-inline">
        <h2>{t('交接设置', 'Handoff settings')}</h2>
        <small>{t('仅测试', 'Test only')}</small>
      </div>
      <p>
        {s.label(strategies[d.strategy])} · {describeVideo(d)} · {outlets[d.channel].ratio} ·{' '}
        {d.photos.length} {t('张图片', 'photos')}
      </p>
      <p>
        {t(
          '仅校验参数并返回回执，不会渲染视频或上传原图。',
          'The test checks the brief and returns a receipt. No rendering or photo uploads.',
        )}
      </p>
      <button className="cb-inline-action" onClick={() => s.show('catalog')}>
        <SlidersHorizontal />
        {t('其他工具', 'Other tools')}
      </button>
    </section>
  )
}

export function CampaignBoard({ s, children }: { s: S; children: ReactNode }) {
  const { t, d } = s
  const stage = d.stage
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
  }, [stage, d.id, d.sku])
  const demo = previewBrief(d)
  const item = demo ?? d
  function adopt() {
    if (!demo) return
    s.accept({
      ...demo,
      turns: [
        turn('user', t('使用 FIZZ 示例商品。', 'Use the FIZZ sample.')),
        turn(
          'assistant',
          t(
            '已添加商品图和卖点。接下来可以调整创作策略。',
            'I added the photos and selling points. You can now choose how to tell the story.',
          ),
        ),
      ],
    })
  }
  const stepHeading = [
    t('商品概览', 'Product brief'),
    t('创作策略', 'Strategy'),
    t('分镜脚本', 'Storyboard'),
    t('核对方案', 'Review'),
  ][stage]
  return (
    <div className="cb-layout">
      <div
        className="cb-main"
        ref={scroll}
        role="region"
        aria-label={t('创作卡片', 'Campaign board')}
      >
        <div className="cb-sheet" key={d.id + '-' + stage}>
          <header className="cb-title cb-inline">
            <h1>{stepHeading}</h1>
            <span className="cb-counter">{stage + 1} / 4</span>
            {demo || isSamplePreview(d) ? (
              <span className="cb-sample-label">{t('示例预览', 'Sample preview')}</span>
            ) : d.sample ? (
              <span className="cb-sample-label">{t('示例商品', 'Sample product')}</span>
            ) : null}
          </header>
          {stage === 0 ? (
            <>
              <ProductCard s={s} d={item} isPreview={!!demo} />
              {valid(item) && <Direction s={s} d={item} />}
            </>
          ) : (
            <>
              <button className="cb-mini-product" onClick={() => s.advance(0)}>
                {d.photos[0] ? (
                  <span className="cb-frame">
                    <Picture a={d.photos[0]} />
                  </span>
                ) : (
                  <Package />
                )}
                <b>{d.name}</b>
                <Destination s={s} d={d} />
                <ChevronRight />
              </button>
              {stage === 1 ? (
                <StrategyCard s={s} />
              ) : (
                <>
                  <StoryCards s={s} review={stage === 3} />
                  {stage === 3 ? (
                    <Handoff s={s} />
                  ) : (
                    <small>
                      {t(
                        '镜头时长和配图仅供参考，可在上方修改每个镜头的文案。',
                        'Timing and photo pairing are suggestions. Edit the copy in each shot.',
                      )}
                    </small>
                  )}
                </>
              )}
            </>
          )}
          {d.changed && (
            <p className="cb-warning" role="status">
              {t(
                '设置已更新，重建分镜前会保留旧版。',
                'Your brief changed. Rebuild to replace the previous storyboard.',
              )}
            </p>
          )}
          {d.link.trim() && (
            <p className="cb-warning">
              {t(
                '请先在商品资料中提取或清空链接。',
                'Extract or clear the pending URL in Product details first.',
              )}
            </p>
          )}
          <footer className="cb-inline cb-actions">
            {stage > 0 ? (
              <button className="cb-inline-action" onClick={() => s.advance(stage - 1)}>
                <ChevronLeft />
                {t('上一步', 'Back')}
              </button>
            ) : demo ? (
              <button className="cb-inline-action" onClick={() => s.show('product')}>
                <PencilLine />
                {t('添加我的商品', 'Add my product')}
              </button>
            ) : (
              <small>
                {d.photos.length} {t('张图片', d.photos.length === 1 ? 'photo' : 'photos')} ·{' '}
                {lines(d.features).length}{' '}
                {t('条卖点', lines(d.features).length === 1 ? 'selling point' : 'selling points')}
              </small>
            )}
            {demo ? (
              <button className="mkcta" onClick={adopt}>
                {t('使用这个示例', 'Use this sample')}
                <ArrowRight />
              </button>
            ) : stage === 3 ? (
              <button className="mkcta" disabled={!scripted(d)} onClick={() => s.price('video')}>
                <Send />
                {t('查看交接报价', 'Review handoff cost')}
              </button>
            ) : (
              <button
                className="mkcta"
                disabled={!!d.link.trim() || !valid(d)}
                onClick={() => s.advance(stage + 1)}
              >
                {
                  [
                    t('选择创作策略', 'Choose strategy'),
                    d.changed
                      ? t('重新生成分镜', 'Rebuild storyboard')
                      : d.script.length
                        ? t('查看分镜', 'Open storyboard')
                        : t('起草分镜', 'Build storyboard'),
                    t('核对交接', 'Review handoff'),
                  ][stage]
                }
                <ArrowRight />
              </button>
            )}
          </footer>
        </div>
      </div>
      {children}
    </div>
  )
}
