import { globalShortcut } from 'electron'
import type { ShortcutPayload, ShortcutResult } from '../shared/types'

export function applyShortcuts(
  payload: ShortcutPayload,
  onTrigger: (soundId: string) => void,
  onStopAll: () => void
): ShortcutResult {
  globalShortcut.unregisterAll()
  const failed: string[] = []
  if (!payload.enabled) return { failed }

  const seen = new Set<string>()

  for (const binding of payload.sounds) {
    const accelerator = binding.accelerator?.trim()
    if (!accelerator) continue
    if (seen.has(accelerator)) {
      failed.push(accelerator)
      continue
    }
    seen.add(accelerator)
    try {
      const ok = globalShortcut.register(accelerator, () => onTrigger(binding.soundId))
      if (!ok) failed.push(accelerator)
    } catch {
      failed.push(accelerator)
    }
  }

  const stopAll = payload.stopAll?.trim()
  if (stopAll) {
    if (seen.has(stopAll)) {
      failed.push(stopAll)
    } else {
      try {
        const ok = globalShortcut.register(stopAll, onStopAll)
        if (!ok) failed.push(stopAll)
      } catch {
        failed.push(stopAll)
      }
    }
  }

  return { failed }
}

export function clearShortcuts(): void {
  globalShortcut.unregisterAll()
}