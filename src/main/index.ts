import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  nativeTheme,
  protocol,
  session,
  shell,
  systemPreferences
} from 'electron'
import { createReadStream, readFileSync, promises as fs } from 'fs'
import { basename, extname, join, parse } from 'path'
import { Readable } from 'stream'
import type {
  AppState,
  ImportedFile,
  OscMessagePayload,
  ShortcutPayload,
  ThemeMode,
  UpdateDownloadRequest
} from '../shared/types'
import { buildMenu } from './menu'
import { OscServer } from './osc'
import { applyShortcuts, clearShortcuts } from './shortcuts'
import { loadState, loadWindowBounds, saveState, saveWindowBounds } from './store'
import { checkForUpdates, downloadUpdate, installUpdate } from './updates'

const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.aif',
  '.aiff',
  '.flac',
  '.ogg',
  '.opus',
  '.caf',
  '.wma',
  '.mp4'
])

const AUDIO_MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.aif': 'audio/aiff',
  '.aiff': 'audio/aiff',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.caf': 'audio/x-caf',
  '.wma': 'audio/x-ms-wma',
  '.mp4': 'audio/mp4'
}

const AUDIO_FILTERS = [
  {
    name: 'Audio',
    extensions: ['mp3', 'wav', 'm4a', 'aac', 'aif', 'aiff', 'flac', 'ogg', 'opus', 'caf', 'wma', 'mp4']
  },
  { name: 'All Files', extensions: ['*'] }
]

if (process.env.CUE_USER_DATA) {
  app.setPath('userData', process.env.CUE_USER_DATA)
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'sbmedia',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true
    }
  }
])

let mainWindow: BrowserWindow | null = null
let currentLanguage: 'zh' | 'en' = 'zh'
const oscServer = new OscServer()

function send(channel: string, ...args: unknown[]): void {
  mainWindow?.webContents.send(channel, ...args)
}

function isAudioFile(filePath: string): boolean {
  return AUDIO_EXTENSIONS.has(extname(filePath).toLowerCase())
}

async function collectAudioFiles(inputs: string[]): Promise<string[]> {
  const found: string[] = []

  async function visit(target: string, depth: number): Promise<void> {
    if (found.length > 2000) return
    try {
      const stat = await fs.stat(target)
      if (stat.isDirectory()) {
        if (depth > 6) return
        const entries = await fs.readdir(target, { withFileTypes: true })
        for (const entry of entries) {
          if (entry.name.startsWith('.')) continue
          await visit(join(target, entry.name), depth + 1)
          if (found.length > 2000) return
        }
      } else if (isAudioFile(target)) {
        found.push(target)
      }
    } catch {
      // Skip unreadable paths rather than aborting the whole import.
    }
  }

  for (const input of inputs) await visit(input, 0)
  return [...new Set(found)]
}

function toImported(filePath: string): ImportedFile {
  const parsed = parse(filePath)
  return {
    path: filePath,
    name: parsed.name,
    fileName: basename(filePath)
  }
}

async function openImportDialog(mode: 'files' | 'folder'): Promise<ImportedFile[]> {
  if (!mainWindow) return []
  const result = await dialog.showOpenDialog(mainWindow, {
    title: mode === 'files' ? 'Import audio' : 'Import folder',
    properties: mode === 'files' ? ['openFile', 'multiSelections'] : ['openDirectory'],
    filters: mode === 'files' ? AUDIO_FILTERS : undefined
  })
  if (result.canceled || result.filePaths.length === 0) return []
  const files = await collectAudioFiles(result.filePaths)
  return files.map(toImported)
}

function updateTitleBar(): void {
  if (!mainWindow || process.platform !== 'win32') return
  const dark = nativeTheme.shouldUseDarkColors
  try {
    mainWindow.setTitleBarOverlay({
      color: dark ? '#1c1c1e' : '#f5f5f7',
      symbolColor: dark ? '#f5f5f7' : '#1d1d1f',
      height: 40
    })
  } catch {
    // Overlay is only available on supported Windows versions.
  }
}

function currentVersion(): string {
  if (app.isPackaged) return app.getVersion()
  try {
    const raw = readFileSync(join(app.getAppPath(), 'package.json'), 'utf8')
    const parsed = JSON.parse(raw) as { version?: string }
    return parsed.version ?? app.getVersion()
  } catch {
    return app.getVersion()
  }
}

function registerIpc(): void {
  ipcMain.handle('state:load', async () => loadState())

  ipcMain.handle('state:save', async (_event, state: AppState) => {
    if (!state || !Array.isArray(state.sounds) || !Array.isArray(state.sets)) return
    await saveState(state)
  })

  ipcMain.handle('dialog:import-files', async () => openImportDialog('files'))
  ipcMain.handle('dialog:import-folder', async () => openImportDialog('folder'))

  ipcMain.handle('files:from-paths', async (_event, paths: unknown) => {
    if (!Array.isArray(paths)) return []
    const valid = paths.filter((value): value is string => typeof value === 'string')
    const files = await collectAudioFiles(valid)
    return files.map(toImported)
  })

  ipcMain.handle('shell:reveal', async (_event, filePath: unknown) => {
    if (typeof filePath === 'string') shell.showItemInFolder(filePath)
  })

  ipcMain.handle('shell:open-external', async (_event, url: unknown) => {
    if (typeof url !== 'string') return
    try {
      const parsed = new URL(url)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        await shell.openExternal(url)
      }
    } catch {
      // Ignore malformed URLs.
    }
  })

  ipcMain.handle('app:set-theme', async (_event, theme: ThemeMode) => {
    nativeTheme.themeSource = theme
    updateTitleBar()
  })

  ipcMain.handle('app:set-language', async (_event, language: 'zh' | 'en') => {
    currentLanguage = language
    buildMenu(currentLanguage)
  })

  ipcMain.handle('shortcuts:set', async (_event, payload: ShortcutPayload) => {
    return applyShortcuts(
      payload,
      (soundId) => send('cue:trigger', soundId),
      () => send('cue:stop-all')
    )
  })

  ipcMain.handle('osc:configure', async (_event, enabled: boolean, port: number) => {
    if (!enabled) {
      oscServer.stop()
      return { ok: true }
    }
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      return { ok: false, error: 'Invalid port' }
    }
    return oscServer.start(
      port,
      (payload: OscMessagePayload) => send('cue:osc', payload),
      (message) => send('cue:osc-error', message)
    )
  })

  ipcMain.handle('audio:ask-permission', async () => {
    if (process.platform === 'darwin') {
      try {
        return await systemPreferences.askForMediaAccess('microphone')
      } catch {
        return false
      }
    }
    return true
  })

  ipcMain.handle('app:version', async () => currentVersion())

  ipcMain.handle('updates:check', async (_event, feedUrl: unknown, currentVersion: unknown) =>
    checkForUpdates(String(feedUrl ?? ''), String(currentVersion ?? '0.0.0'))
  )

  ipcMain.handle('updates:download', async (event, request: UpdateDownloadRequest) =>
    downloadUpdate(request, (progress) => {
      if (!event.sender.isDestroyed()) event.sender.send('updates:progress', progress)
    })
  )

  ipcMain.handle('updates:install', async (_event, filePath: unknown) =>
    installUpdate(String(filePath ?? ''))
  )

  ipcMain.handle('app:about', async () => {
    if (process.platform === 'darwin') {
      app.showAboutPanel()
    } else if (mainWindow) {
      await dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Cue',
        message: `Cue ${currentVersion()}`,
        detail: '作者：郝科东 · 视觉设计：郝科东\n抖音：https://v.douyin.com/m4IlhKdTqsc/'
      })
    }
  })
}

async function createWindow(): Promise<void> {
  const isMac = process.platform === 'darwin'
  const isWindows = process.platform === 'win32'
  const savedBounds = await loadWindowBounds()

  mainWindow = new BrowserWindow({
    x: savedBounds.x,
    y: savedBounds.y,
    width: savedBounds.width,
    height: savedBounds.height,
    minWidth: 980,
    minHeight: 640,
    show: false,
    title: 'Cue',
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac
      ? {
          trafficLightPosition: { x: 16, y: 18 },
          vibrancy: 'under-window' as const,
          visualEffectState: 'active' as const
        }
      : {}),
    ...(isWindows
      ? {
          titleBarOverlay: {
            color: nativeTheme.shouldUseDarkColors ? '#1c1c1e' : '#f5f5f7',
            symbolColor: nativeTheme.shouldUseDarkColors ? '#f5f5f7' : '#1d1d1f',
            height: 40
          }
        }
      : {}),
    backgroundColor: isMac ? '#00000000' : nativeTheme.shouldUseDarkColors ? '#1c1c1e' : '#f5f5f7',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  mainWindow.once('ready-to-show', () => {
    if (savedBounds.maximized) mainWindow?.maximize()
    mainWindow?.show()
  })

  mainWindow.on('close', () => {
    if (!mainWindow) return
    const bounds = mainWindow.getNormalBounds()
    void saveWindowBounds({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      maximized: mainWindow.isMaximized()
    })
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(async () => {
    const savedState = await loadState()
    if (savedState?.settings.language === 'zh' || savedState?.settings.language === 'en') {
      currentLanguage = savedState.settings.language
    }
    nativeTheme.themeSource = savedState?.settings.theme ?? 'system'

    session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
      const allowed = new Set(['media', 'midi', 'midiSysex', 'speaker-selection'])
      callback(allowed.has(permission))
    })
    session.defaultSession.setPermissionCheckHandler((_contents, permission) => {
      const allowed = new Set(['media', 'midi', 'midiSysex', 'speaker-selection'])
      return allowed.has(permission)
    })

    protocol.handle('sbmedia', async (request) => {
      try {
        const url = new URL(request.url)
        const target = url.searchParams.get('path')
        if (!target) return new Response('Missing path', { status: 400 })
        const stat = await fs.stat(target)
        if (!stat.isFile()) return new Response('Not found', { status: 404 })
        const total = stat.size
        const type = AUDIO_MIME[extname(target).toLowerCase()] ?? 'application/octet-stream'
        const headers: Record<string, string> = {
          'Content-Type': type,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache'
        }
        const range = request.headers.get('range')
        const match = range ? /bytes=(\d*)-(\d*)/.exec(range) : null
        if (match && (match[1] || match[2])) {
          const start = match[1] ? Number(match[1]) : Math.max(0, total - Number(match[2]))
          const end = match[2] && match[1] ? Math.min(Number(match[2]), total - 1) : total - 1
          if (start > end || start >= total) {
            return new Response(null, {
              status: 416,
              headers: { 'Content-Range': `bytes */${total}` }
            })
          }
          const stream = Readable.toWeb(createReadStream(target, { start, end }))
          return new Response(stream as ReadableStream, {
            status: 206,
            headers: {
              ...headers,
              'Content-Range': `bytes ${start}-${end}/${total}`,
              'Content-Length': String(end - start + 1)
            }
          })
        }
        const stream = Readable.toWeb(createReadStream(target))
        return new Response(stream as ReadableStream, {
          status: 200,
          headers: { ...headers, 'Content-Length': String(total) }
        })
      } catch {
        return new Response('Not found', { status: 404 })
      }
    })

    app.setAboutPanelOptions({
      applicationName: 'Cue',
      applicationVersion: currentVersion(),
      version: currentVersion(),
      copyright: 'Copyright © 2026',
      credits: '作者：郝科东 · 视觉设计：郝科东\n抖音：https://v.douyin.com/m4IlhKdTqsc/'
    })

    buildMenu(currentLanguage)
    registerIpc()
    await createWindow()

    nativeTheme.on('updated', updateTitleBar)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('will-quit', () => {
    clearShortcuts()
    oscServer.stop()
  })
}