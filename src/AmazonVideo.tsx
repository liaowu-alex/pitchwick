import { useEffect, useRef, useState } from 'react'
import { Download, PencilLine, X } from 'lucide-react'
import { exportVideo } from './exportVideo.ts'
import { loadSources, draw, resolution } from './render.ts'
import { total } from './story.ts'
import { download, saveProject } from './files.ts'
import type { Lang, Project } from './types.ts'

export function AmazonVideo({
  project,
  accountId,
  lang,
  onSaved,
  onEdit,
  close,
}: {
  project: Project
  accountId?: string
  lang: Lang
  onSaved: (p: Project) => void
  onEdit: (p: Project) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [movie, setMovie] = useState<{ url: string; blob: Blob }>()
  const [percent, progress] = useState(0)
  const [failed, fail] = useState(false)
  const [saved, save] = useState<boolean>()
  const [height, resize] = useState(1080)
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const cut = project.cuts.find((c) => c.id === project.active)!
  const duration = total(cut)
  const [width] = resolution(project.ratio, height)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    const ac = new AbortController()
    let url = ''
    fail(false)
    progress(0)
    async function render() {
      const sources = await loadSources(project.assets)
      const blob = await exportVideo({
        width,
        height,
        duration,
        signal: ac.signal,
        draw: (canvas, sec) => draw(canvas, cut, sec, sources),
        onProgress: (n) => progress(Math.floor(100 * n)),
      })
      if (ac.signal.aborted) return
      url = URL.createObjectURL(blob)
      setMovie({ url, blob })
      try {
        await saveProject(project, accountId)
        if (!ac.signal.aborted) {
          save(true)
          onSaved(project)
        }
      } catch {
        if (!ac.signal.aborted) save(false)
      }
    }
    render().catch(() => {
      if (!ac.signal.aborted) fail(true)
    })
    return () => {
      ac.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [project, height, accountId])
  return (
    <dialog
      className="amz-video"
      ref={dialog}
      aria-labelledby="amz-heading"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="mkflex">
        <h2 id="amz-heading">{project.label}</h2>
        <span className="mkpush" />
        <button className="ic" aria-label={t('关闭', 'Close')} onClick={close}>
          <X />
        </button>
      </div>
      {movie ? (
        <video
          src={movie.url}
          controls
          autoPlay
          muted
          playsInline
          loop
          aria-label={t('商品视频', 'Product video')}
        />
      ) : failed ? (
        <p role="alert">
          {t(
            '无法编码此视频，请尝试 720p 或在桌面 Chrome 打开。',
            'Video encoding failed. Try 720p or open the workspace in desktop Chrome.',
          )}
        </p>
      ) : (
        <div role="status" className="amz-render">
          <b>
            {t('正在生成商品视频', 'Rendering your video')} · {percent}%
          </b>
          <progress max={100} value={percent} />
        </div>
      )}
      <p>
        {width} × {height} · {duration}s · 24 fps · {t('静音 MP4', 'Silent MP4')}
        {saved === true && t(' · 项目已保存', ' · Saved to My projects')}
      </p>
      {saved === false && (
        <p role="alert">
          {t(
            '项目未保存，请先下载成片。',
            'Storage is full or unavailable. Download the video before closing.',
          )}
        </p>
      )}
      <div className="mkflex mkwrap">
        {movie && (
          <button
            className="mkcta"
            onClick={() =>
              download(movie.blob, 'Amazon-' + project.distribution!.sku + '-' + height + 'p.mp4')
            }
          >
            <Download />
            {t('下载 MP4', 'Download MP4')}
          </button>
        )}
        {failed && height === 1080 && (
          <button className="mkcta" onClick={() => resize(720)}>
            {t('尝试 720p', 'Try 720p')}
          </button>
        )}
        {movie || failed ? (
          <button className="mkborder" onClick={() => onEdit(project)}>
            <PencilLine />
            {t('编辑视频', 'Edit video')}
          </button>
        ) : (
          <button className="mkborder" onClick={close}>
            {t('取消', 'Cancel')}
          </button>
        )}
      </div>
    </dialog>
  )
}
