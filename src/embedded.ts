// The portable build embeds static media without changing portable project asset IDs.
export const mediaUrl = (path: string) =>
  (globalThis as { pitchwickAssets?: Record<string, string> }).pitchwickAssets?.[path] ?? path
