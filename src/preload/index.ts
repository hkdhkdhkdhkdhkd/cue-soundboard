import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  AppState,
  CueApi,
  OscMessagePayload,
  ShortcutPayload,
  ThemeMode,
  UpdateDownloadRequest
} from '../shared/types'

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: CueApi = {
  platform: process.platform,
  loadState: () => ipcRenderer.invoke('state:load') as Promise<AppState | null>,
  saveState: (state: AppState) => ipcRenderer.invoke('state:save', state) as Promise<void>,
  importFiles: () => ipcRenderer.invoke('dialog:import-files'),
  importFolder: () => ipcRenderer.invoke('dialog:import-folder'),
  filesFromPaths: (paths: string[]) => ipcRenderer.invoke('files:from-paths', paths),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  revealFile: (filePath: string) => ipcRenderer.invoke('shell:reveal', filePath),
  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  setTheme: (theme: ThemeMode) => ipcRenderer.invoke('app:set-theme', theme),
  setLanguage: (language: 'zh' | 'en') => ipcRenderer.invoke('app:set-language', language),
  setShortcuts: (payload: ShortcutPayload) => ipcRenderer.invoke('shortcuts:set', payload),
  configureOsc: (enabled: boolean, port: number) =>
    ipcRenderer.invoke('osc:configure', enabled, port),
  askAudioPermission: () => ipcRenderer.invoke('audio:ask-permission'),
  getVersion: () => ipcRenderer.invoke('app:version'),
  showAbout: () => ipcRenderer.invoke('app:about'),
  checkUpdates: (feedUrl: string, currentVersion: string) =>
    ipcRenderer.invoke('updates:check', feedUrl, currentVersion),
  downloadUpdate: (request: UpdateDownloadRequest) =>
    ipcRenderer.invoke('updates:download', request),
  installUpdate: (filePath: string) => ipcRenderer.invoke('updates:install', filePath),
  onUpdateProgress: (callback) => subscribe('updates:progress', callback),
  onTrigger: (callback: (soundId: string) => void) => subscribe('cue:trigger', callback),
  onStopAll: (callback: () => void) => subscribe('cue:stop-all', callback),
  onOpenSettings: (callback: () => void) => subscribe('cue:open-settings', callback),
  onOsc: (callback: (payload: OscMessagePayload) => void) => subscribe('cue:osc', callback),
  onOscError: (callback: (message: string) => void) => subscribe('cue:osc-error', callback)
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('cue', api)
} else {
  // @ts-expect-error fallback when context isolation is disabled
  window.cue = api
}