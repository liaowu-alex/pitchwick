import { Picker } from './Picker.tsx'
import {
  ArrowLeftRight,
  Check,
  Eye,
  BookOpen,
  MessageSquareQuote,
  MousePointerClick,
  PackageOpen,
  Target,
  Video,
} from 'lucide-react'
import { type Strategy, skillDescription } from './adPlan.ts'
import { strategies } from './studioData.ts'
import { presets, videoModels, videoSpec } from './studioModels.ts'
import type { StudioState as S } from './useStudio.ts'

const icons = {
  pitch: Target,
  demo: PackageOpen,
  ugc: Video,
  problem: MousePointerClick,
  story: BookOpen,
  before: ArrowLeftRight,
  reaction: Eye,
  drama: MessageSquareQuote,
}

export function SkillChoices({ s, closeAfterPick = false }: { s: S; closeAfterPick?: boolean }) {
  const { d, t } = s
  return (
    <div className="rs-skills">
      <div className="rs-angle" role="group" aria-label={t('创作技能', 'Skill')}>
        {(Object.keys(strategies) as Strategy[]).map((key) => {
          const Icon = icons[key]
          return (
            <button
              key={key}
              title={skillDescription(key, s.lang)}
              aria-pressed={key === d.strategy}
              onClick={() => {
                s.update({ strategy: key })
                if (closeAfterPick) s.dismiss()
              }}
            >
              <Icon />
              {s.label(strategies[key])}
              {d.strategy === key && <Check className="rs-check" />}
            </button>
          )
        })}
      </div>
      <small aria-live="polite">{skillDescription(d.strategy, s.lang)}</small>
    </div>
  )
}
export function ModelChoices({ s }: { s: S }) {
  const { t, d } = s
  const spec = videoSpec(d)
  const selected = presets[spec.videoModel]
  return (
    <>
      <section className="rs-video-settings">
        <div className="rs-flex">
          <h3>{t('视频模型', 'Video model')}</h3>
          <span className="rs-tag">{t('交接测试', 'Test only')}</span>
        </div>
        <small>
          {t(
            '把以下参数写入工具请求。不会调用视频服务或生成视频。',
            'These settings go into the tool request. The test returns a receipt without rendering a video.',
          )}
        </small>
        <div
          className="rs-angle rs-video-list"
          role="group"
          aria-label={t('视频模型', 'Video model')}
        >
          {videoModels.map((id) => {
            const model = presets[id]
            return (
              <button
                key={id}
                aria-pressed={spec.videoModel === id}
                onClick={() => s.update({ videoModel: id })}
              >
                <div>
                  <b>{model.name}</b>
                  <small>
                    {model.resolutions.join(' / ')} · {model.seconds.join(' / ')}s
                  </small>
                </div>
                {spec.videoModel === id && <Check className="rs-check" />}
              </button>
            )
          })}
        </div>
        <div className="rs-video-fields">
          <div>
            {t('分辨率', 'Resolution')}
            <Picker
              label={t('分辨率', 'Resolution')}
              value={spec.resolution}
              disabled={selected.resolutions.length === 1}
              onChange={(resolution) => s.update({ resolution })}
              choices={selected.resolutions.map((id) => ({ id, label: id }))}
            />
          </div>
          <div>
            {t('时长', 'Duration')}
            <Picker
              label={t('时长', 'Duration')}
              value={String(spec.seconds)}
              onChange={(n) => s.update({ seconds: Number(n) })}
              choices={selected.seconds.map((n) => ({
                id: String(n),
                label: n + t(' 秒', ' seconds'),
              }))}
            />
          </div>
        </div>
      </section>
      <section className="rs-chat-settings">
        <h3>{t('对话模型', 'Chat model')}</h3>
        <Picker
          label={t('对话模型', 'Chat model')}
          value={s.useModel ? 'provider:' + s.textModel : 'local'}
          onChange={(id) => s.switchModel(id === 'local' ? '' : id.slice('provider:'.length))}
          choices={[
            {
              id: 'local',
              label: t('本地规划助手 · 内置规则', 'Local planner · Built-in rules'),
            },
            ...s.textModels.map((id) => ({ id: 'provider:' + id, label: id })),
          ]}
        />
        <small>
          {s.textModels.length
            ? t(
                '选用外部模型后，对话文本和近期记录会发给服务商，可能产生费用。',
                'Choosing a provider sends text prompts and recent chat to that provider. Fees may apply.',
              )
            : t(
                '本地按规则规划分镜。配置兼容 OpenAI 的文字服务后，可在此选择其他模型。',
                'The local planner uses rules. Connect an OpenAI-compatible text provider to list its models here.',
              )}
        </small>
      </section>
      <button className="mkcta" onClick={s.dismiss}>
        {t('完成', 'Done')}
        <Check />
      </button>
    </>
  )
}
