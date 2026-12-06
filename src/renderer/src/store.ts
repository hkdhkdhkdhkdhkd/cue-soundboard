import { create } from 'zustand'
import type {
  AppState,
  ImportedFile,
  LanguageSetting,
  Sound,
  SoundSet,
  Settings,
  ThemeMode,
  ToneKey
} from '@shared/types'
import { TONES, uid } from './utils'

export interface Toast {
  id: string
  message: string
  tone: 'default' | 'error'
}

export interface ContextMenuState {
  x: number
  y: number
  kind: 'sound' | 'set'
  id: string
}

interface AppStore extends AppState {
  loaded: boolean
  settingsOpen: boolean
  onboardingOpen: boolean
  selectedSoundId: string | null
  trimEditorId: string | null
  midiLearnId: string | null
  contextMenu: ContextMenuState | null
  toasts: Toast[]
  hydrate: (state: AppState | null) => void
  addSounds: (files: ImportedFile[]) => { added: number; skipped: number }
  updateSound: (id: string, patch: Partial<Sound>) => void
  removeSound: (id: string) => void
  createSet: (name: string) => string
  renameSet: (id: string, name: string) => void
  deleteSet: (id: string) => void
  setActiveSet: (id: string) => void
  setLayout: (layout: SoundSet['layout']) => void
  setAutoAdvance: (setId: string, value: boolean) => void
  toggleSoundInSet: (setId: string, soundId: string) => void
  removeSoundFromSet: (setId: string, soundId: string) => void
  reorderSet: (setId: string, from: number, to: number) => void
  updateSettings: (patch: Partial<Settings>) => void
  openSettings: () => void
  closeSettings: () => void
  openOnboarding: () => void
  closeOnboarding: () => void
  selectSound: (id: string | null) => void
  openTrim: (id: string) => void
  closeTrim: () => void
  setMidiLearn: (id: string | null) => void
  setContextMenu: (menu: ContextMenuState | null) => void
  addToast: (message: string, tone?: Toast['tone']) => void
  dismissToast: (id: string) => void
}

const defaultSettings: Settings = {
  language: 'system',
  theme: 'system',
  defaultOutputId: null,
  masterVolume: 1,
  enableGlobalShortcuts: true,
  stopAllHotkey: 'CommandOrControl+Shift+Space',
  midiEnabled: false,
  midiInputId: null,
  oscEnabled: false,
  oscPort: 9000,
  allLayout: 'grid',
  updateFeedUrl: 'https://api.github.com/repos/hkdhkdhkdhkdhkd/cue-soundboard',
  autoCheckUpdates: true,
  onboardingDone: false
}

function makeDefaultSet(): SoundSet {
  const zh = navigator.language.toLowerCase().startsWith('zh')
  return {
    id: uid(),
    name: zh ? '我的合集' : 'My Sounds',
    soundIds: [],
    layout: 'grid',
    autoAdvance: true,
    createdAt: Date.now()
  }
}

function createInitial(): AppStore {
  const set = makeDefaultSet()
  return {
    version: 1,
    sounds: [],
    sets: [set],
    activeSetId: 'all',
    settings: { ...defaultSettings },
    loaded: false,
    settingsOpen: false,
    onboardingOpen: false,
    selectedSoundId: null,
    trimEditorId: null,
    midiLearnId: null,
    contextMenu: null,
    toasts: [],
    hydrate: () => undefined,
    addSounds: () => ({ added: 0, skipped: 0 }),
    updateSound: () => undefined,
    removeSound: () => undefined,
    createSet: () => '',
    renameSet: () => undefined,
    deleteSet: () => undefined,
    setActiveSet: () => undefined,
    setLayout: () => undefined,
    setAutoAdvance: () => undefined,
    toggleSoundInSet: () => undefined,
    removeSoundFromSet: () => undefined,
    reorderSet: () => undefined,
    updateSettings: () => undefined,
    openSettings: () => undefined,
    closeSettings: () => undefined,
    openOnboarding: () => undefined,
    closeOnboarding: () => undefined,
    selectSound: () => undefined,
    openTrim: () => undefined,
    closeTrim: () => undefined,
    setMidiLearn: () => undefined,
    setContextMenu: () => undefined,
    addToast: () => undefined,
    dismissToast: () => undefined
  }
}

function normalizeSound(sound: Sound): Sound {
  return {
    id: sound.id ?? uid(),
    name: sound.name ?? '',
    path: sound.path ?? '',
    fileName: sound.fileName ?? '',
    duration: Number(sound.duration) || 0,
    tone: TONES.includes(sound.tone) ? sound.tone : 'blue',
    emoji: sound.emoji || '🎵',
    hotkey: sound.hotkey ?? null,
    midiNote: sound.midiNote ?? null,
    volume: Number.isFinite(sound.volume) ? sound.volume : 1,
    triggerMode: 'toggle',
    loop: Boolean(sound.loop),
    fadeIn: Number(sound.fadeIn) || 0,
    fadeOut: Number(sound.fadeOut) || 0,
    trimStart: Number(sound.trimStart) || 0,
    trimEnd: Number(sound.trimEnd) || 0,
    outputDeviceId: sound.outputDeviceId ?? null,
    note: sound.note ?? '',
    createdAt: sound.createdAt ?? Date.now()
  }
}

export const useAppStore = create<AppStore>((set, get) => ({
  ...createInitial(),

  hydrate: (state) => {
    if (!state) {
      set({ loaded: true })
      return
    }
    const settings: Settings = {
      ...defaultSettings,
      ...state.settings,
      language: (['system', 'zh', 'en'] as LanguageSetting[]).includes(state.settings?.language)
        ? state.settings.language
        : 'system',
      theme: (['system', 'light', 'dark'] as ThemeMode[]).includes(state.settings?.theme)
        ? state.settings.theme
        : 'system',
      oscPort: Number(state.settings?.oscPort) || 9000,
      masterVolume: Number.isFinite(state.settings?.masterVolume)
        ? Math.max(0, Math.min(1, state.settings.masterVolume))
        : 1,
      updateFeedUrl:
        typeof state.settings?.updateFeedUrl === 'string' && state.settings.updateFeedUrl.trim()
          ? state.settings.updateFeedUrl
          : 'https://api.github.com/repos/hkdhkdhkdhkdhkd/cue-soundboard',
      autoCheckUpdates:
        typeof state.settings?.autoCheckUpdates === 'boolean'
          ? state.settings.autoCheckUpdates
          : true,
      onboardingDone:
        typeof state.settings?.onboardingDone === 'boolean'
          ? state.settings.onboardingDone
          : false
    }

    const sounds = (state.sounds ?? []).map(normalizeSound)
    const sets = (state.sets ?? []).map((item): SoundSet => ({
      ...item,
      soundIds: (item.soundIds ?? []).filter((id) => sounds.some((sound) => sound.id === id)),
      layout: item.layout === 'list' ? 'list' : 'grid',
      autoAdvance: item.autoAdvance !== false
    }))
    const activeSetId =
      state.activeSetId === 'all' || sets.some((item) => item.id === state.activeSetId)
        ? state.activeSetId
        : 'all'

    set({
      version: 1,
      sounds,
      sets,
      activeSetId,
      settings,
      loaded: true
    })
  },

  addSounds: (files) => {
    const state = get()
    const existing = new Set(state.sounds.map((sound) => sound.path))
    const fresh = files.filter((file) => file.path && !existing.has(file.path))
    if (fresh.length === 0) return { added: 0, skipped: files.length }

    const now = Date.now()
    const created: Sound[] = fresh.map((file, index) => ({
      id: uid(),
      name: file.name || file.fileName,
      path: file.path,
      fileName: file.fileName,
      duration: 0,
      tone: TONES[(state.sounds.length + index) % TONES.length] as ToneKey,
      emoji: '🎵',
      hotkey: null,
      midiNote: null,
      volume: 1,
      triggerMode: 'toggle',
      loop: false,
      fadeIn: 0,
      fadeOut: 0,
      trimStart: 0,
      trimEnd: 0,
      outputDeviceId: null,
      note: '',
      createdAt: now + index
    }))

    const targetSet =
      state.activeSetId !== 'all'
        ? state.sets.find((item) => item.id === state.activeSetId)
        : state.sets.length === 1
          ? state.sets[0]
          : null

    set({
      sounds: [...state.sounds, ...created],
      sets: targetSet
        ? state.sets.map((item) =>
            item.id === targetSet.id
              ? { ...item, soundIds: [...item.soundIds, ...created.map((sound) => sound.id)] }
              : item
          )
        : state.sets
    })

    return { added: created.length, skipped: files.length - created.length }
  },

  updateSound: (id, patch) => {
    set((state) => ({
      sounds: state.sounds.map((sound) => (sound.id === id ? { ...sound, ...patch } : sound))
    }))
  },

  removeSound: (id) => {
    set((state) => ({
      sounds: state.sounds.filter((sound) => sound.id !== id),
      sets: state.sets.map((item) => ({
        ...item,
        soundIds: item.soundIds.filter((soundId) => soundId !== id)
      })),
      selectedSoundId: state.selectedSoundId === id ? null : state.selectedSoundId,
      trimEditorId: state.trimEditorId === id ? null : state.trimEditorId,
      midiLearnId: state.midiLearnId === id ? null : state.midiLearnId
    }))
  },

  createSet: (name) => {
    const setItem: SoundSet = {
      id: uid(),
      name,
      soundIds: [],
      layout: 'grid',
      autoAdvance: true,
      createdAt: Date.now()
    }
    set((state) => ({ sets: [...state.sets, setItem], activeSetId: setItem.id }))
    return setItem.id
  },

  renameSet: (id, name) => {
    set((state) => ({
      sets: state.sets.map((item) => (item.id === id ? { ...item, name } : item))
    }))
  },

  deleteSet: (id) => {
    set((state) => ({
      sets: state.sets.filter((item) => item.id !== id),
      activeSetId: state.activeSetId === id ? 'all' : state.activeSetId
    }))
  },

  setActiveSet: (id) => set({ activeSetId: id, selectedSoundId: null }),

  setLayout: (layout) => {
    const state = get()
    if (state.activeSetId === 'all') {
      set({ settings: { ...state.settings, allLayout: layout } })
    } else {
      set({
        sets: state.sets.map((item) =>
          item.id === state.activeSetId ? { ...item, layout } : item
        )
      })
    }
  },

  setAutoAdvance: (setId, value) => {
    set((state) => ({
      sets: state.sets.map((item) =>
        item.id === setId ? { ...item, autoAdvance: value } : item
      )
    }))
  },

  toggleSoundInSet: (setId, soundId) => {
    set((state) => ({
      sets: state.sets.map((item) => {
        if (item.id !== setId) return item
        const has = item.soundIds.includes(soundId)
        return {
          ...item,
          soundIds: has
            ? item.soundIds.filter((id) => id !== soundId)
            : [...item.soundIds, soundId]
        }
      })
    }))
  },

  removeSoundFromSet: (setId, soundId) => {
    set((state) => ({
      sets: state.sets.map((item) =>
        item.id === setId
          ? { ...item, soundIds: item.soundIds.filter((id) => id !== soundId) }
          : item
      )
    }))
  },

  reorderSet: (setId, from, to) => {
    if (from === to || from < 0 || to < 0) return
    if (setId === 'all') {
      set((state) => {
        const next = [...state.sounds]
        const [moved] = next.splice(from, 1)
        if (!moved) return state
        next.splice(to, 0, moved)
        return { sounds: next }
      })
      return
    }
    set((state) => ({
      sets: state.sets.map((item) => {
        if (item.id !== setId) return item
        const next = [...item.soundIds]
        const [moved] = next.splice(from, 1)
        if (!moved) return item
        next.splice(to, 0, moved)
        return { ...item, soundIds: next }
      })
    }))
  },

  updateSettings: (patch) => {
    set((state) => ({ settings: { ...state.settings, ...patch } }))
  },

  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  openOnboarding: () => set({ onboardingOpen: true }),
  closeOnboarding: () => set({ onboardingOpen: false }),
  selectSound: (id) => set({ selectedSoundId: id }),
  openTrim: (id) => set({ trimEditorId: id }),
  closeTrim: () => set({ trimEditorId: null }),
  setMidiLearn: (id) => set({ midiLearnId: id }),
  setContextMenu: (menu) => set({ contextMenu: menu }),

  addToast: (message, tone = 'default') => {
    const id = uid()
    set((state) => ({ toasts: [...state.toasts, { id, message, tone }] }))
    window.setTimeout(() => get().dismissToast(id), 3400)
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  }
}))

export function persistedState(state: AppStore): AppState {
  return {
    version: 1,
    sounds: state.sounds,
    sets: state.sets,
    activeSetId: state.activeSetId,
    settings: state.settings
  }
}

export function activeSetSounds(state: AppStore): Sound[] {
  if (state.activeSetId === 'all') return state.sounds
  const setItem = state.sets.find((item) => item.id === state.activeSetId)
  if (!setItem) return []
  return setItem.soundIds
    .map((id) => state.sounds.find((sound) => sound.id === id))
    .filter((sound): sound is Sound => Boolean(sound))
}

export { defaultSettings }