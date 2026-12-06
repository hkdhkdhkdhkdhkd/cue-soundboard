import { app } from 'electron'
import { promises as fs } from 'fs'
import { join } from 'path'
import type { AppState } from '../shared/types'

export interface WindowBounds {
  x?: number
  y?: number
  width: number
  height: number
  maximized: boolean
}

function statePath(): string {
  return join(app.getPath('userData'), 'state.json')
}

function boundsPath(): string {
  return join(app.getPath('userData'), 'window.json')
}

export async function loadState(): Promise<AppState | null> {
  try {
    const raw = await fs.readFile(statePath(), 'utf8')
    const parsed = JSON.parse(raw) as AppState
    if (!parsed || !Array.isArray(parsed.sounds) || !Array.isArray(parsed.sets)) return null
    return parsed
  } catch {
    return null
  }
}

export async function saveState(state: AppState): Promise<void> {
  const dir = app.getPath('userData')
  await fs.mkdir(dir, { recursive: true })
  const tmp = `${statePath()}.tmp`
  await fs.writeFile(tmp, JSON.stringify(state, null, 2), 'utf8')
  await fs.rename(tmp, statePath())
}

const defaultBounds: WindowBounds = { width: 1240, height: 800, maximized: false }

export async function loadWindowBounds(): Promise<WindowBounds> {
  try {
    const raw = await fs.readFile(boundsPath(), 'utf8')
    const parsed = JSON.parse(raw) as WindowBounds
    return {
      ...defaultBounds,
      ...parsed,
      width: Math.max(parsed.width || defaultBounds.width, 960),
      height: Math.max(parsed.height || defaultBounds.height, 620)
    }
  } catch {
    return { ...defaultBounds }
  }
}

export async function saveWindowBounds(bounds: WindowBounds): Promise<void> {
  try {
    await fs.writeFile(boundsPath(), JSON.stringify(bounds, null, 2), 'utf8')
  } catch {
    // Window bounds are a nice-to-have; never block quitting on them.
  }
}