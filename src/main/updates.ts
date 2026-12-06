import { app, net, shell } from 'electron'
import { createHash } from 'node:crypto'
import { createWriteStream, promises as fs } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type {
  UpdateCheckResult,
  UpdateDownloadRequest,
  UpdateInfo,
  UpdateProgress
} from '../shared/types'

const MAX_UPDATE_BYTES = 1.5 * 1024 * 1024 * 1024

function parseVersion(value: string): number[] {
  return value
    .replace(/^v/i, '')
    .split(/[.+-]/)
    .slice(0, 3)
    .map((part) => Number.parseInt(part, 10) || 0)
}

export function compareVersions(a: string, b: string): number {
  const av = parseVersion(a)
  const bv = parseVersion(b)
  for (let i = 0; i < 3; i += 1) {
    if ((av[i] ?? 0) !== (bv[i] ?? 0)) return (av[i] ?? 0) - (bv[i] ?? 0)
  }
  return 0
}

function assertHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url
  } catch {
    return null
  }
}

function normalizeDownload(
  downloads: unknown,
  platform: string
): { url?: string; sha256?: string } {
  if (!downloads || typeof downloads !== 'object') return {}
  const entry = (downloads as Record<string, unknown>)[platform]
  if (typeof entry === 'string') return { url: entry }
  if (entry && typeof entry === 'object') {
    const record = entry as Record<string, unknown>
    return {
      url: typeof record.url === 'string' ? record.url : undefined,
      sha256: typeof record.sha256 === 'string' ? record.sha256 : undefined
    }
  }
  return {}
}

function parseNotes(value: unknown): UpdateInfo['notes'] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string')
  }
  if (value && typeof value === 'object') {
    const result: Record<string, string[]> = {}
    for (const [key, list] of Object.entries(value as Record<string, unknown>)) {
      if (Array.isArray(list)) {
        result[key] = list.filter((item): item is string => typeof item === 'string')
      }
    }
    return result
  }
  return undefined
}

function resolveFeed(feed: URL): { url: string; github: boolean } {
  const host = feed.hostname.toLowerCase()
  if (host === 'api.github.com') {
    const match = feed.pathname.match(/^\/repos\/([^/]+)\/([^/]+)/)
    if (match) {
      const repo = match[2].replace(/\.git$/, '')
      return {
        url: `https://api.github.com/repos/${match[1]}/${repo}/releases/latest`,
        github: true
      }
    }
  }
  if (host === 'github.com' || host === 'www.github.com') {
    const match = feed.pathname.match(/^\/([^/]+)\/([^/?#]+)/)
    if (match) {
      return {
        url: `https://api.github.com/repos/${match[1]}/${match[2].replace(/\.git$/, '')}/releases/latest`,
        github: true
      }
    }
  }
  return { url: feed.toString(), github: false }
}

function parseGithubRelease(data: Record<string, unknown>): UpdateInfo | null {
  const tag = typeof data.tag_name === 'string' ? data.tag_name : ''
  const name = typeof data.name === 'string' ? data.name : ''
  const version = (tag || name).replace(/^v/i, '').trim()
  if (!/^\d+(\.\d+){0,3}([-+][\w.-]+)?$/.test(version)) return null

  const extensions =
    process.platform === 'darwin' ? ['.dmg'] : process.platform === 'win32' ? ['.exe', '.msi'] : []
  const assets = Array.isArray(data.assets)
    ? (data.assets as Array<Record<string, unknown>>)
    : []
  const asset = assets.find((item) => {
    const assetName = typeof item.name === 'string' ? item.name.toLowerCase() : ''
    return extensions.some((extension) => assetName.endsWith(extension))
  })
  const assetApiUrl = typeof asset?.url === 'string' ? asset.url : ''
  const assetWebUrl =
    typeof asset?.browser_download_url === 'string' ? asset.browser_download_url : ''
  const body = typeof data.body === 'string' ? data.body : ''
  const notes = body
    .split('\n')
    .filter((line) => /^\s*[-*]\s+\S/.test(line))
    .map((line) => line.replace(/^\s*[-*]\s+/, '').trim())
    .slice(0, 12)

  return {
    version,
    date: typeof data.published_at === 'string' ? data.published_at.slice(0, 10) : undefined,
    notes: notes.length > 0 ? notes : undefined,
    // The API asset URL redirects to release-assets.githubusercontent.com, which stays
    // reachable on networks where github.com itself is blocked.
    url: assertHttpUrl(assetApiUrl || assetWebUrl)?.toString(),
    fileName: typeof asset?.name === 'string' ? asset.name : undefined,
    size: typeof asset?.size === 'number' ? asset.size : undefined
  }
}

export async function checkForUpdates(
  feedUrl: string,
  currentVersion: string
): Promise<UpdateCheckResult> {
  const feed = assertHttpUrl(String(feedUrl ?? '').trim())
  if (!feed) return { ok: false, error: 'invalid-url' }
  const target = resolveFeed(feed)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const response = await net.fetch(target.url, {
      signal: controller.signal,
      headers: {
        'user-agent': `Cue/${currentVersion}`,
        'cache-control': 'no-cache',
        accept: target.github ? 'application/vnd.github+json' : 'application/json'
      }
    })
    if (!response.ok) {
      if (target.github && response.status === 404) return { ok: false, error: 'no-release' }
      return { ok: false, error: `http-${response.status}` }
    }
    const text = await response.text()
    if (text.length > 512 * 1024) return { ok: false, error: 'invalid-manifest' }
    const data = JSON.parse(text) as Record<string, unknown>

    if (target.github) {
      const latest = parseGithubRelease(data)
      if (!latest) return { ok: false, error: 'invalid-manifest' }
      return {
        ok: true,
        available: compareVersions(latest.version, currentVersion) > 0,
        latest
      }
    }

    const version = typeof data.version === 'string' ? data.version.trim() : ''
    if (!/^\d+(\.\d+){0,3}([-+][\w.-]+)?$/.test(version)) {
      return { ok: false, error: 'invalid-manifest' }
    }

    const download = normalizeDownload(data.downloads, process.platform)
    const latest: UpdateInfo = {
      version,
      date: typeof data.date === 'string' ? data.date : undefined,
      notes: parseNotes(data.notes),
      url: download.url ? assertHttpUrl(download.url)?.toString() : undefined,
      sha256: download.sha256
    }
    return {
      ok: true,
      available: compareVersions(version, currentVersion) > 0,
      latest
    }
  } catch {
    return { ok: false, error: 'network' }
  } finally {
    clearTimeout(timer)
  }
}

function updatesDir(): string {
  return path.join(app.getPath('temp'), 'cue-updates')
}

export async function downloadUpdate(
  request: UpdateDownloadRequest,
  onProgress: (progress: UpdateProgress) => void
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const url = assertHttpUrl(String(request?.url ?? ''))
  if (!url) return { ok: false, error: 'invalid-url' }

  const response = await net.fetch(
    url.toString(),
    url.hostname === 'api.github.com'
      ? { headers: { accept: 'application/octet-stream' } }
      : undefined
  ).catch(() => null)
  if (!response || !response.ok || !response.body) {
    return { ok: false, error: response ? `http-${response.status}` : 'network' }
  }

  const total = Number(response.headers.get('content-length') ?? 0) || request.size || 0
  if (total > MAX_UPDATE_BYTES) return { ok: false, error: 'too-large' }

  const disposition = response.headers.get('content-disposition') ?? ''
  const dispositionName = /filename="?([^";]+)"?/i.exec(disposition)?.[1]
  const sourceName = request.fileName?.trim() || dispositionName || path.basename(url.pathname)
  const baseName = sourceName.replace(/[^\w.\- ]+/g, '_').slice(-120)
  const fileName = `${Date.now()}-${baseName || 'Cue-update'}`
  const dir = updatesDir()
  const target = path.join(dir, fileName)

  try {
    await fs.mkdir(dir, { recursive: true })
    const hash = createHash('sha256')
    let received = 0
    let lastSent = 0
    const stream = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0])
    stream.on('data', (chunk: Buffer) => {
      received += chunk.length
      if (received > MAX_UPDATE_BYTES) {
        stream.destroy(new Error('too-large'))
        return
      }
      hash.update(chunk)
      const now = Date.now()
      if (now - lastSent > 120) {
        lastSent = now
        onProgress({
          received,
          total,
          percent: total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0
        })
      }
    })
    await pipeline(stream, createWriteStream(target))

    if (request.sha256) {
      const digest = hash.digest('hex').toLowerCase()
      if (digest !== request.sha256.trim().toLowerCase()) {
        await fs.unlink(target).catch(() => undefined)
        return { ok: false, error: 'checksum' }
      }
    }
    onProgress({ received, total: total || received, percent: 100 })
    return { ok: true, path: target }
  } catch {
    await fs.unlink(target).catch(() => undefined)
    return { ok: false, error: 'write-failed' }
  }
}

export async function installUpdate(
  filePath: string
): Promise<{ ok: boolean; error?: string }> {
  const dir = updatesDir()
  const resolved = path.resolve(String(filePath ?? ''))
  if (!resolved.startsWith(`${dir}${path.sep}`)) return { ok: false, error: 'unsupported' }
  const ext = path.extname(resolved).toLowerCase()
  if (!['.dmg', '.exe', '.msi'].includes(ext)) return { ok: false, error: 'unsupported' }
  try {
    await fs.access(resolved)
  } catch {
    return { ok: false, error: 'missing' }
  }
  const failure = await shell.openPath(resolved)
  if (failure) return { ok: false, error: 'open-failed' }
  setTimeout(() => app.quit(), 900)
  return { ok: true }
}