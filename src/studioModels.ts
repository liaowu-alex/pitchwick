import presets from '../server/video-presets.json' with { type: 'json' }

export { presets }
export type VideoModel = keyof typeof presets
export const videoModels = Object.keys(presets) as VideoModel[]
export type VideoSpec = { videoModel: VideoModel; resolution: string; seconds: number }

// A missing preset is normal for sessions saved before model selection existed.
export function videoSpec(input: Partial<VideoSpec>): VideoSpec {
  const videoModel =
    input.videoModel && Object.hasOwn(presets, input.videoModel) ? input.videoModel : 'minimax-h3'
  const preset = presets[videoModel]
  return {
    videoModel,
    resolution: preset.resolutions.find((r) => r === input.resolution) ?? preset.resolutions[0],
    seconds:
      preset.seconds.find((n) => n === input.seconds) ?? (input.seconds ? preset.seconds[0] : 15),
  }
}

export function describeVideo(input: Partial<VideoSpec>) {
  const { videoModel, resolution, seconds } = videoSpec(input)
  return [presets[videoModel].name, resolution, seconds + 's'].join(' · ')
}
