import { ArrayBufferTarget, Muxer } from 'mp4-muxer'

type ExportOptions = {
  width: number
  height: number
  duration: number
  draw: (canvas: HTMLCanvasElement, time: number) => void
  onProgress: (fraction: number) => void
  signal: AbortSignal
}

const fps = 24
const timestamp = (i: number) => Math.round((i * 1_000_000) / fps)

async function selectCodec(width: number, height: number, signal: AbortSignal) {
  if (
    typeof globalThis.VideoEncoder?.isConfigSupported !== 'function' ||
    typeof VideoFrame !== 'function'
  ) {
    throw new TypeError('This browser does not support WebCodecs video export.')
  }
  // Baseline AVC avoids B-frame reordering. Level 4 supports both orientations of 1080p.
  for (const codec of ['avc1.42E028', 'avc1.420028']) {
    signal.throwIfAborted()
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      framerate: fps,
      bitrate: width * height > 1_500_000 ? 8_000_000 : 5_000_000,
      latencyMode: 'quality',
      avc: { format: 'avc' },
    }
    const support = await VideoEncoder.isConfigSupported(config)
    signal.throwIfAborted()
    if (support.supported) return config
  }
  throw new TypeError('H.264 encoding is not supported at this resolution.')
}

function waitForRoom(encoder: VideoEncoder, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const wake = () => {
      encoder.removeEventListener('dequeue', wake)
      signal.removeEventListener('abort', wake)
      resolve()
    }
    signal.addEventListener('abort', wake)
    encoder.addEventListener('dequeue', wake)
  })
}

/** Render a silent MP4. All times supplied by the editor are in seconds. */
export async function exportVideo(options: ExportOptions): Promise<Blob> {
  const { width, height, duration, draw, onProgress, signal } = options
  signal.throwIfAborted()
  if (![width, height].every((n) => Number.isInteger(n) && n > 0 && n % 2 === 0)) {
    throw new RangeError('H.264 requires positive even dimensions.')
  }
  const count = Math.max(1, Math.round(duration * fps))
  if (!(duration > 0) || !Number.isSafeInteger(timestamp(count))) {
    throw new RangeError('Invalid video duration.')
  }
  const config = await selectCodec(width, height, signal)
  signal.throwIfAborted()
  const target = new ArrayBufferTarget()
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width, height, frameRate: fps },
    fastStart: 'in-memory',
  })
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  // Propagate failures from WebCodecs callbacks into the producer, even under backpressure.
  const stop = new AbortController()
  const cancel = () => stop.abort(signal.reason)
  let written = 0
  const encoder = new VideoEncoder({
    output(chunk, metadata) {
      if (stop.signal.aborted) return
      try {
        muxer.addVideoChunk(chunk, metadata)
        written++
        if (written < count) onProgress(written / count)
      } catch (error) {
        stop.abort(error)
      }
    },
    error(error) {
      stop.abort(error)
    },
  })
  const close = () => {
    if (encoder.state !== 'closed') encoder.close()
  }
  signal.addEventListener('abort', cancel)
  stop.signal.addEventListener('abort', close)
  try {
    encoder.configure(config)
    onProgress(0)
    for (let i = 0; i < count; i++) {
      stop.signal.throwIfAborted()
      while (encoder.encodeQueueSize >= 4) {
        await waitForRoom(encoder, stop.signal)
        stop.signal.throwIfAborted()
      }
      draw(canvas, i / fps)
      stop.signal.throwIfAborted()
      // Round absolute timestamps, never accumulate truncated microseconds.
      const frame = new VideoFrame(canvas, {
        timestamp: timestamp(i),
        duration: timestamp(i + 1) - timestamp(i),
      })
      try {
        encoder.encode(frame, { keyFrame: i % (2 * fps) === 0 })
      } finally {
        frame.close()
      }
      if (i % 8 === 7) await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    await encoder.flush()
    stop.signal.throwIfAborted()
    if (written !== count) throw new Error('Incomplete H.264 stream.')
    muxer.finalize()
    const video = new Blob([target.buffer], { type: 'video/mp4' })
    onProgress(1)
    return video
  } catch (error) {
    const reason = stop.signal.aborted ? stop.signal.reason : error
    if (reason instanceof DOMException && reason.name === 'NotSupportedError') {
      throw new TypeError('H.264 encoding is not available.', { cause: reason })
    }
    throw reason
  } finally {
    signal.removeEventListener('abort', cancel)
    stop.signal.removeEventListener('abort', close)
    close()
    canvas.width = canvas.height = 0
  }
}
