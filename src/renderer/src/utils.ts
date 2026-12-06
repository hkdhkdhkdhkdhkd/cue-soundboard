import type { ToneKey } from '@shared/types'

export const TONES: ToneKey[] = [
  'blue',
  'indigo',
  'purple',
  'pink',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'gray'
]

export const EMOJIS = ['🎵', '🎸', '🥁', '🎹', '🎺', '🎬', '🔔', '⚡️', '🔥', '💥', '✨', '🌊', '🎤', '📣', '🚀', '🌙', '☀️', '❤️', '👏', '😂', '😮', '🫧', '🎯', '🧨']

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function mediaUrl(filePath: string): string {
  return `sbmedia://local/?path=${encodeURIComponent(filePath)}`
}

export function formatTime(seconds: number, precise = false): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  const secsText = precise
    ? secs.toFixed(1).padStart(4, '0')
    : Math.floor(secs).toString().padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secsText}`
  }
  return `${minutes}:${secsText}`
}

const MAC_SYMBOLS: Record<string, string> = {
  CommandOrControl: '⌘',
  Command: '⌘',
  Control: '⌃',
  Alt: '⌥',
  Shift: '⇧'
}

const MAC_KEY_SYMBOLS: Record<string, string> = {
  Space: 'Space',
  Up: '↑',
  Down: '↓',
  Left: '←',
  Right: '→',
  Escape: 'Esc',
  Enter: 'Return',
  Backspace: '⌫',
  Delete: '⌦',
  Tab: '⇥',
  Plus: '+'
}

const WIN_MODIFIERS: Record<string, string> = {
  CommandOrControl: 'Ctrl',
  Command: 'Ctrl',
  Control: 'Ctrl',
  Alt: 'Alt',
  Shift: 'Shift'
}

const WIN_KEYS: Record<string, string> = {
  Space: 'Space',
  Up: '↑',
  Down: '↓',
  Left: '←',
  Right: '→',
  Escape: 'Esc',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Delete: 'Del',
  Tab: 'Tab',
  Plus: '+'
}

export function isMacPlatform(): boolean {
  return (window.cue?.platform ?? '') === 'darwin' || navigator.platform.toLowerCase().includes('mac')
}

export function formatHotkey(accelerator: string | null | undefined): string {
  if (!accelerator) return '—'
  const parts = accelerator.split('+').filter(Boolean)
  const mac = isMacPlatform()
  const modifiers = parts.filter((part) => part in MAC_SYMBOLS)
  const key = parts.find((part) => !(part in MAC_SYMBOLS)) ?? ''

  if (mac) {
    const order = ['Control', 'Alt', 'Shift', 'CommandOrControl', 'Command']
    const symbols = order
      .filter((name) => modifiers.includes(name))
      .map((name) => MAC_SYMBOLS[name])
      .join('')
    return `${symbols}${MAC_KEY_SYMBOLS[key] ?? key.toUpperCase()}`
  }

  const mods = modifiers.map((name) => WIN_MODIFIERS[name]).join('+')
  const keyText = WIN_KEYS[key] ?? (key.length === 1 ? key.toUpperCase() : key)
  return mods ? `${mods}+${keyText}` : keyText
}

export function isGlobalAccelerator(accelerator: string | null | undefined): boolean {
  if (!accelerator) return false
  const parts = accelerator.split('+').filter(Boolean)
  if (parts.length < 2) return false
  const hasModifier = parts.some((part) =>
    ['CommandOrControl', 'Command', 'Control', 'Alt'].includes(part)
  )
  return hasModifier
}

const SPECIAL_KEYS: Record<string, string> = {
  ' ': 'Space',
  Spacebar: 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Esc: 'Escape',
  Escape: 'Escape',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Tab: 'Tab',
  '+': 'Plus',
  '=': '=',
  '-': '-'
}

export function acceleratorFromEvent(event: KeyboardEvent): string | null {
  const key = event.key
  if (['Meta', 'Control', 'Alt', 'Shift', 'CapsLock'].includes(key)) return null

  const parts: string[] = []
  if (event.metaKey || event.ctrlKey) parts.push('CommandOrControl')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')

  let normalized = SPECIAL_KEYS[key]
  if (!normalized) {
    if (/^F\d{1,2}$/.test(key)) normalized = key
    else if (key.length === 1) normalized = key.toUpperCase()
    else return null
  }

  parts.push(normalized)
  return parts.join('+')
}

export function noteName(note: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const octave = Math.floor(note / 12) - 1
  return `${names[note % 12]}${octave}`
}

export function loadDuration(filePath: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio()
    audio.preload = 'metadata'
    const cleanup = (): void => {
      audio.removeAttribute('src')
      audio.load()
    }
    const timer = window.setTimeout(() => {
      cleanup()
      resolve(0)
    }, 15000)
    audio.addEventListener(
      'loadedmetadata',
      () => {
        window.clearTimeout(timer)
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0
        cleanup()
        resolve(duration)
      },
      { once: true }
    )
    audio.addEventListener(
      'error',
      () => {
        window.clearTimeout(timer)
        cleanup()
        resolve(0)
      },
      { once: true }
    )
    audio.src = mediaUrl(filePath)
  })
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}