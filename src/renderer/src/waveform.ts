import { mediaUrl } from './utils'

const cache = new Map<string, number[]>()

export async function getPeaks(filePath: string, buckets = 300): Promise<number[]> {
  const key = `${filePath}:${buckets}`
  const cached = cache.get(key)
  if (cached) return cached

  const response = await fetch(mediaUrl(filePath))
  if (!response.ok) throw new Error('Could not read file')
  const data = await response.arrayBuffer()
  const context = new OfflineAudioContext(1, 1, 44100)
  const buffer = await context.decodeAudioData(data)
  const channel = buffer.getChannelData(0)
  const step = Math.max(1, Math.floor(channel.length / buckets))
  const peaks: number[] = []

  for (let i = 0; i < buckets; i += 1) {
    const from = i * step
    const to = Math.min(channel.length, from + step)
    let peak = 0
    for (let j = from; j < to; j += 1) {
      const value = Math.abs(channel[j])
      if (value > peak) peak = value
    }
    peaks.push(peak)
  }

  const max = Math.max(...peaks, 0.0001)
  const normalized = peaks.map((peak) => peak / max)
  cache.set(key, normalized)
  return normalized
}