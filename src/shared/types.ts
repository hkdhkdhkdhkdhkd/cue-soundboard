export type ToneKey =
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'pink'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'teal'
  | 'gray'

export type TriggerMode = 'toggle'

export type LayoutMode = 'grid' | 'list'

export type ThemeMode = 'system' | 'light' | 'dark'

export type LanguageSetting = 'system' | 'zh' | 'en'

export interface Sound {
  id: string
  name: string
  path: string
  fileName: string
  duration: number
  tone: ToneKey
  emoji: string
  hotkey: string | null
  midiNote: number | null
  volume: number
  triggerMode: TriggerMode
  loop: boolean
  fadeIn: number
  fadeOut: number
  trimStart: number
  trimEnd: number
  outputDeviceId: string | null
  note: string
  createdAt: number
}

export interface SoundSet {
  id: string
  name: string
  soundIds: string[]
  layout: LayoutMode
  autoAdvance: boolean
  createdAt: number
}

export interface Settings {
  language: LanguageSetting
  theme: ThemeMode
  defaultOutputId: string | null
  masterVolume: number
  enableGlobalShortcuts: boolean
  stopAllHotkey: string | null
  midiEnabled: boolean
  midiInputId: string | null
  oscEnabled: boolean
  oscPort: number
  allLayout: LayoutMode
  updateFeedUrl: string
  autoCheckUpdates: boolean
  onboardingDone: boolean
}

export interface AppState {
  version: 1
  sounds: Sound[]
  sets: SoundSet[]
  activeSetId: string
  settings: Settings
}

export interface ImportedFile {
  path: string
  name: string
  fileName: string
}

export interface ShortcutBinding {
  soundId: string
  accelerator: string
}

export interface ShortcutPayload {
  enabled: boolean
  sounds: ShortcutBinding[]
  stopAll: string | null
}

export interface ShortcutResult {
  failed: string[]
}

export interface OscMessagePayload {
  address: string
  args: (string | number)[]
}

export interface UpdateInfo {
  version: string
  date?: string
  notes?: string[] | Record<string, string[]>
  url?: string
  fileName?: string
  size?: number
  sha256?: string
}

export interface UpdateCheckResult {
  ok: boolean
  available?: boolean
  latest?: UpdateInfo
  error?: string
}

export interface UpdateProgress {
  percent: number
  received: number
  total: number
}

export interface UpdateDownloadRequest {
  url: string
  fileName?: string
  size?: number
  sha256?: string
}

export interface CueApi {
  platform: string
  loadState: () => Promise<AppState | null>
  saveState: (state: AppState) => Promise<void>
  importFiles: () => Promise<ImportedFile[]>
  importFolder: () => Promise<ImportedFile[]>
  filesFromPaths: (paths: string[]) => Promise<ImportedFile[]>
  getPathForFile: (file: File) => string
  revealFile: (filePath: string) => Promise<void>
  openExternal: (url: string) => Promise<void>
  setTheme: (theme: ThemeMode) => Promise<void>
  setLanguage: (language: 'zh' | 'en') => Promise<void>
  setShortcuts: (payload: ShortcutPayload) => Promise<ShortcutResult>
  configureOsc: (enabled: boolean, port: number) => Promise<{ ok: boolean; error?: string }>
  askAudioPermission: () => Promise<boolean>
  getVersion: () => Promise<string>
  showAbout: () => Promise<void>
  checkUpdates: (feedUrl: string, currentVersion: string) => Promise<UpdateCheckResult>
  downloadUpdate: (
    request: UpdateDownloadRequest
  ) => Promise<{ ok: boolean; path?: string; error?: string }>
  installUpdate: (filePath: string) => Promise<{ ok: boolean; error?: string }>
  onUpdateProgress: (callback: (progress: UpdateProgress) => void) => () => void
  onTrigger: (callback: (soundId: string) => void) => () => void
  onStopAll: (callback: () => void) => () => void
  onOpenSettings: (callback: () => void) => () => void
  onOsc: (callback: (payload: OscMessagePayload) => void) => () => void
  onOscError: (callback: (message: string) => void) => () => void
}