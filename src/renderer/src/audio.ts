import { useSyncExternalStore } from 'react'
import type { Sound } from '@shared/types'
import { clamp, mediaUrl } from './utils'

export interface PlaybackStatus {
  playing: boolean
  progress: number
  elapsed: number
  duration: number
  soundId: string | null
}

type EngineError = 'missing' | 'device'

interface Instance {
  sound: Sound
  audio: HTMLAudioElement
  start: number
  end: number
  stopping: boolean
  stopAt: number
  settled: boolean
}

interface PlayOverrides {
  trimStart?: number
  trimEnd?: number
}

class AudioEngine {
  private instances = new Map<string, Instance[]>()
  private listeners = new Set<() => void>()
  private version = 0
  private ticker: number | null = null
  private master = 1
  private defaultOutputId: string | null = null

  onError: ((code: EngineError) => void) | null = null
  onEnded: ((soundId: string) => void) | null = null
  resolveSound: ((soundId: string) => Sound | undefined) | null = null

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): number => this.version

  private emit(): void {
    this.version += 1
    for (const listener of this.listeners) listener()
  }

  setMaster(value: number): void {
    this.master = clamp(value, 0, 1)
  }

  setDefaultOutput(deviceId: string | null): void {
    this.defaultOutputId = deviceId || null
  }

  async play(sound: Sound, overrides?: PlayOverrides): Promise<void> {
    const existing = this.instances.get(sound.id) ?? []

    if (existing.length > 0) {
      this.stop(sound.id)
      return
    }

    const audio = new Audio()
    audio.preload = 'auto'

    const start = Math.max(0, overrides?.trimStart ?? sound.trimStart ?? 0)
    const requestedEnd = overrides?.trimEnd ?? (sound.trimEnd > 0 ? sound.trimEnd : 0)

    const instance: Instance = {
      sound,
      audio,
      start,
      end: requestedEnd,
      stopping: false,
      stopAt: 0,
      settled: false
    }

    audio.volume = clamp(sound.volume * this.master, 0, 1)

    const sink = sound.outputDeviceId || this.defaultOutputId
    if (sink) {
      const media = audio as HTMLAudioElement & {
        setSinkId?: (id: string) => Promise<void>
      }
      if (typeof media.setSinkId === 'function') {
        try {
          await media.setSinkId(sink)
        } catch {
          this.onError?.('device')
        }
      }
    }

    const list = this.instances.get(sound.id) ?? []
    list.push(instance)
    this.instances.set(sound.id, list)
    this.ensureTicker()
    this.emit()

    const handleFailure = (): void => {
      if (instance.settled) return
      instance.settled = true
      this.removeInstance(instance)
      this.onError?.('missing')
    }

    audio.addEventListener(
      'loadedmetadata',
      () => {
        if (instance.settled) return
        const mediaDuration = Number.isFinite(audio.duration) ? audio.duration : 0
        if (mediaDuration > 0) {
          instance.end = requestedEnd > 0 ? Math.min(requestedEnd, mediaDuration) : mediaDuration
          const safeStart = Math.min(start, Math.max(0, mediaDuration - 0.02))
          try {
            audio.currentTime = safeStart
          } catch {
            // Ignore seek failures on unusual codecs.
          }
        }
        void audio.play().catch(handleFailure)
      },
      { once: true }
    )
    audio.addEventListener('error', handleFailure, { once: true })

    audio.src = mediaUrl(sound.path)
    audio.load()
  }

  stop(soundId: string, immediate = false): void {
    const list = this.instances.get(soundId)
    if (!list) return
    for (const instance of [...list]) {
      if (instance.stopping || instance.settled) continue
      if (immediate) {
        this.finish(instance, false)
      } else {
        instance.stopping = true
        instance.stopAt = performance.now() + 80
      }
    }
    this.ensureTicker()
    this.emit()
  }

  stopAll(): void {
    for (const soundId of [...this.instances.keys()]) this.stop(soundId)
  }

  getStatus(soundId: string): PlaybackStatus {
    const list = this.instances.get(soundId)
    const instance = list?.find((item) => !item.stopping && !item.settled)
    if (!instance) {
      return { playing: false, progress: 0, elapsed: 0, duration: 0, soundId: null }
    }
    const end = instance.end > 0 ? instance.end : instance.audio.duration || 0
    const elapsed = Math.max(0, instance.audio.currentTime - instance.start)
    const duration = Math.max(0, end - instance.start)
    return {
      playing: true,
      progress: duration > 0 ? clamp(elapsed / duration, 0, 1) : 0,
      elapsed,
      duration,
      soundId
    }
  }

  getActiveCount(): number {
    let count = 0
    for (const list of this.instances.values()) {
      count += list.filter((item) => !item.stopping && !item.settled).length
    }
    return count
  }

  private liveSound(id: string, fallback: Sound): Sound {
    return this.resolveSound?.(id) ?? fallback
  }

  private tick = (): void => {
    const now = performance.now()

    for (const list of [...this.instances.values()]) {
      for (const instance of [...list]) {
        if (instance.settled) continue
        const audio = instance.audio
        const sound = this.liveSound(instance.sound.id, instance.sound)

        if (instance.stopping) {
          const remain = Math.max(0, instance.stopAt - now)
          audio.volume = clamp((sound.volume * this.master * remain) / 80, 0, 1)
          if (remain <= 0) this.finish(instance, false)
          continue
        }

        const mediaDuration = Number.isFinite(audio.duration) ? audio.duration : 0
        if (mediaDuration <= 0) continue
        if (instance.end <= 0) instance.end = mediaDuration

        if (audio.currentTime >= instance.end - 0.01) {
          if (sound.loop) {
            try {
              audio.currentTime = instance.start
            } catch {
              // Ignore.
            }
          } else {
            this.finish(instance, true)
            continue
          }
        }

        const elapsed = Math.max(0, audio.currentTime - instance.start)
        let gain = 1
        if (sound.fadeIn > 0) gain = Math.min(gain, elapsed / sound.fadeIn)
        if (sound.fadeOut > 0) {
          gain = Math.min(gain, (instance.end - audio.currentTime) / sound.fadeOut)
        }
        audio.volume = clamp(sound.volume * this.master * Math.max(0, gain), 0, 1)
      }
    }

    this.emit()
    if (this.instances.size === 0) this.stopTicker()
  }

  private finish(instance: Instance, natural: boolean): void {
    if (instance.settled) return
    instance.settled = true
    try {
      instance.audio.pause()
      instance.audio.removeAttribute('src')
      instance.audio.load()
    } catch {
      // Ignore teardown errors.
    }
    this.removeInstance(instance)
    if (natural) this.onEnded?.(instance.sound.id)
  }

  private removeInstance(instance: Instance): void {
    const list = this.instances.get(instance.sound.id)
    if (!list) return
    const index = list.indexOf(instance)
    if (index >= 0) list.splice(index, 1)
    if (list.length === 0) this.instances.delete(instance.sound.id)
    if (this.instances.size === 0) this.stopTicker()
    this.emit()
  }

  private ensureTicker(): void {
    if (this.ticker !== null) return
    this.ticker = window.setInterval(this.tick, 80)
  }

  private stopTicker(): void {
    if (this.ticker === null) return
    window.clearInterval(this.ticker)
    this.ticker = null
  }
}

export const engine = new AudioEngine()

export function useEngineVersion(): number {
  return useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot)
}