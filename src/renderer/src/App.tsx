import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import type { AppState, ImportedFile, LayoutMode, Sound } from '@shared/types'
import { engine } from './audio'
import { translate, useLang, useT } from './i18n'
import { activeSetSounds, persistedState, useAppStore } from './store'
import {
  acceleratorFromEvent,
  formatHotkey,
  isGlobalAccelerator,
  loadDuration,
  noteName
} from './utils'
import { ContextMenu } from './components/ContextMenu'
import { ConfirmDialog, NameDialog } from './components/Dialogs'
import { EmptyState } from './components/EmptyState'
import { Footer } from './components/Footer'
import { Inspector } from './components/Inspector'
import { Onboarding } from './components/Onboarding'
import { SettingsModal } from './components/SettingsModal'
import { ShowList } from './components/ShowList'
import { Sidebar } from './components/Sidebar'
import { SoundGrid } from './components/SoundGrid'
import { Toolbar } from './components/Toolbar'
import { TrimEditor } from './components/TrimEditor'
import { Toasts } from './components/UI'

interface NameDialogState {
  mode: 'create' | 'rename'
  id?: string
  value: string
}

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
}

async function hydrateDurations(files: ImportedFile[]): Promise<void> {
  for (const file of files) {
    const sound = useAppStore.getState().sounds.find((item) => item.path === file.path)
    if (!sound || sound.duration > 0) continue
    const duration = await loadDuration(file.path)
    if (duration > 0) {
      useAppStore.getState().updateSound(sound.id, { duration })
    }
  }
}

export default function App(): JSX.Element {
  const t = useT()
  const lang = useLang()

  const loaded = useAppStore((state) => state.loaded)
  const sounds = useAppStore((state) => state.sounds)
  const sets = useAppStore((state) => state.sets)
  const activeSetId = useAppStore((state) => state.activeSetId)
  const settings = useAppStore((state) => state.settings)
  const selectedSoundId = useAppStore((state) => state.selectedSoundId)
  const trimEditorId = useAppStore((state) => state.trimEditorId)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const onboardingOpen = useAppStore((state) => state.onboardingOpen)
  const openOnboarding = useAppStore((state) => state.openOnboarding)
  const addToast = useAppStore((state) => state.addToast)
  const selectSound = useAppStore((state) => state.selectSound)
  const openTrim = useAppStore((state) => state.openTrim)
  const closeTrim = useAppStore((state) => state.closeTrim)
  const closeSettings = useAppStore((state) => state.closeSettings)
  const createSet = useAppStore((state) => state.createSet)
  const renameSet = useAppStore((state) => state.renameSet)
  const deleteSet = useAppStore((state) => state.deleteSet)
  const removeSound = useAppStore((state) => state.removeSound)
  const setLayout = useAppStore((state) => state.setLayout)
  const setAutoAdvance = useAppStore((state) => state.setAutoAdvance)
  const midiLearnId = useAppStore((state) => state.midiLearnId)

  const [search, setSearch] = useState('')
  const [dragging, setDragging] = useState(false)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [midiDevices, setMidiDevices] = useState<{ id: string; name: string }[]>([])
  const [midiStatus, setMidiStatus] = useState<'idle' | 'ready' | 'unavailable'>('idle')
  const [oscStatus, setOscStatus] = useState<'off' | 'on' | 'error'>('off')
  const [version, setVersion] = useState('')
  const [nameDialog, setNameDialog] = useState<NameDialogState | null>(null)
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(null)

  const dragCounter = useRef(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const lastPlayedRef = useRef<string | null>(null)
  const shortcutWarningRef = useRef('')

  const triggerSound = useCallback((id: string) => {
    const sound = useAppStore.getState().sounds.find((item) => item.id === id)
    if (!sound) return
    lastPlayedRef.current = id
    void engine.play(sound)
  }, [])

  const addImported = useCallback(
    (files: ImportedFile[]) => {
      const result = useAppStore.getState().addSounds(files)
      if (result.added > 0) addToast(translate('toast.imported', { n: result.added }))
      if (result.skipped > 0) addToast(translate('toast.skipped', { n: result.skipped }))
      if (result.added === 0 && result.skipped === 0) {
        addToast(translate('toast.noAudio'), 'error')
      }
      void hydrateDurations(files)
    },
    [addToast]
  )

  const importFiles = useCallback(async () => {
    try {
      const files = await window.cue.importFiles()
      if (files.length > 0) addImported(files)
    } catch {
      addToast(translate('toast.importError'), 'error')
    }
  }, [addImported, addToast])

  const importFolder = useCallback(async () => {
    try {
      const files = await window.cue.importFolder()
      if (files.length > 0) addImported(files)
    } catch {
      addToast(translate('toast.importError'), 'error')
    }
  }, [addImported, addToast])

  const refreshDevices = useCallback(async (_request = false): Promise<boolean> => {
    try {
      const list = await navigator.mediaDevices.enumerateDevices()
      setDevices(list.filter((device) => device.kind === 'audiooutput'))
      return true
    } catch {
      return false
    }
  }, [])

  const requestAccess = useCallback(async (): Promise<boolean> => {
    try {
      const granted = await window.cue.askAudioPermission()
      if (!granted) {
        addToast(translate('toast.micDenied'), 'error')
        return false
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      await refreshDevices(true)
      return true
    } catch {
      addToast(translate('toast.micDenied'), 'error')
      return false
    }
  }, [addToast, refreshDevices])

  useEffect(() => {
    let cancelled = false
    void window.cue.loadState().then((state: AppState | null) => {
      if (cancelled) return
      useAppStore.getState().hydrate(state)
      if (!state) {
        void window.cue.saveState(persistedState(useAppStore.getState()))
      } else {
        const pending = useAppStore
          .getState()
          .sounds.filter((sound) => sound.duration === 0)
          .map((sound) => ({ path: sound.path, name: sound.name, fileName: sound.fileName }))
        if (pending.length > 0) void hydrateDurations(pending)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!loaded) return
    let timer: number | undefined
    let lastJson = JSON.stringify(persistedState(useAppStore.getState()))

    const unsubscribe = useAppStore.subscribe((state) => {
      if (!state.loaded) return
      const snapshot = persistedState(state)
      const json = JSON.stringify(snapshot)
      if (json === lastJson) return
      lastJson = json
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        void window.cue.saveState(snapshot).catch(() => undefined)
      }, 220)
    })

    return () => {
      unsubscribe()
      window.clearTimeout(timer)
    }
  }, [loaded])

  useEffect(() => {
    if (!loaded) return
    if (!settings.onboardingDone) openOnboarding()
  }, [loaded, settings.onboardingDone, openOnboarding])

  useEffect(() => {
    if (!loaded) return
    let cancelled = false
    let timer: number | undefined
    void window.cue.getVersion().then((value) => {
      if (cancelled) return
      setVersion(value)
      const current = useAppStore.getState().settings
      if (!current.autoCheckUpdates || !current.updateFeedUrl) return
      timer = window.setTimeout(() => {
        void window.cue
          .checkUpdates(current.updateFeedUrl, value)
          .then((result) => {
            if (cancelled || !result.ok || !result.available || !result.latest) return
            useAppStore
              .getState()
              .addToast(translate('toast.updateAvailable', { version: result.latest.version }))
          })
          .catch(() => undefined)
      }, 2600)
    })
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [loaded])

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    void window.cue.setLanguage(lang)
  }, [lang])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = (): void => {
      const dark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
    }
    apply()
    void window.cue.setTheme(settings.theme)
    if (settings.theme === 'system') {
      media.addEventListener('change', apply)
      return () => media.removeEventListener('change', apply)
    }
  }, [settings.theme])

  useEffect(() => {
    engine.setMaster(settings.masterVolume)
  }, [settings.masterVolume])

  useEffect(() => {
    engine.setDefaultOutput(settings.defaultOutputId)
  }, [settings.defaultOutputId])

  useEffect(() => {
    engine.resolveSound = (id) => useAppStore.getState().sounds.find((sound) => sound.id === id)
    return () => {
      engine.resolveSound = null
    }
  }, [])

  useEffect(() => {
    engine.onError = (code) => {
      const message =
        code === 'device' ? translate('toast.deviceFallback') : translate('toast.fileMissing')
      useAppStore.getState().addToast(message, code === 'device' ? 'default' : 'error')
    }
    engine.onEnded = (soundId) => {
      const state = useAppStore.getState()
      if (state.activeSetId === 'all') return
      const set = state.sets.find((item) => item.id === state.activeSetId)
      if (!set || set.layout !== 'list' || !set.autoAdvance) return
      const ordered = activeSetSounds(state)
      const index = ordered.findIndex((sound) => sound.id === soundId)
      const next = ordered[index + 1]
      if (!next) return
      window.setTimeout(() => {
        const current = useAppStore.getState().sounds.find((sound) => sound.id === next.id)
        if (!current) return
        lastPlayedRef.current = current.id
        void engine.play(current)
      }, 140)
    }
    return () => {
      engine.onError = null
      engine.onEnded = null
    }
  }, [])

  useEffect(() => {
    const offTrigger = window.cue.onTrigger((soundId) => triggerSound(soundId))
    const offStop = window.cue.onStopAll(() => engine.stopAll())
    const offSettings = window.cue.onOpenSettings(() => useAppStore.getState().openSettings())
    const offOsc = window.cue.onOsc((payload) => {
      if (payload.address === '/cue/stop' || payload.address === '/stop') {
        engine.stopAll()
        return
      }
      const match = payload.address.match(/^\/cue\/(\d+)$/)
      if (!match) return
      const index = Number(match[1]) - 1
      const state = useAppStore.getState()
      const ordered = activeSetSounds(state)
      const sound = ordered[index]
      if (sound) triggerSound(sound.id)
    })
    const offOscError = window.cue.onOscError((message) => {
      useAppStore.getState().addToast(translate('toast.oscError', { message }), 'error')
    })
    return () => {
      offTrigger()
      offStop()
      offSettings()
      offOsc()
      offOscError()
    }
  }, [triggerSound])

  useEffect(() => {
    if (!loaded) return
    const timer = window.setTimeout(async () => {
      const state = useAppStore.getState()
      const bindings = state.sounds
        .filter((sound) => sound.hotkey && isGlobalAccelerator(sound.hotkey))
        .map((sound) => ({ soundId: sound.id, accelerator: sound.hotkey as string }))
      const result = await window.cue.setShortcuts({
        enabled: state.settings.enableGlobalShortcuts,
        sounds: bindings,
        stopAll: state.settings.stopAllHotkey
      })
      const failed = result.failed.join('|')
      if (failed && failed !== shortcutWarningRef.current) {
        shortcutWarningRef.current = failed
        useAppStore
          .getState()
          .addToast(
            translate('toast.shortcutConflict', {
              keys: result.failed.map((key) => formatHotkey(key)).join(', ')
            }),
            'error'
          )
      } else if (!failed) {
        shortcutWarningRef.current = ''
      }
    }, 260)
    return () => window.clearTimeout(timer)
  }, [loaded, sounds, settings.enableGlobalShortcuts, settings.stopAllHotkey])

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      const modifier = event.metaKey || event.ctrlKey

      if (modifier && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
        return
      }
      if (modifier && event.key === ',') {
        event.preventDefault()
        useAppStore.getState().openSettings()
        return
      }
      if (
        event.key === ' ' &&
        !typing &&
        target?.tagName !== 'BUTTON' &&
        !settingsOpen &&
        !trimEditorId &&
        !nameDialog &&
        !confirmDialog
      ) {
        event.preventDefault()
        engine.stopAll()
        return
      }
      if (typing || modifier || event.altKey) return

      const accelerator = acceleratorFromEvent(event)
      if (!accelerator) return
      const state = useAppStore.getState()
      const sound = state.sounds.find((item) => item.hotkey === accelerator)
      if (sound) {
        event.preventDefault()
        state.selectSound(sound.id)
        triggerSound(sound.id)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [settingsOpen, trimEditorId, nameDialog, confirmDialog, triggerSound])

  useEffect(() => {
    if (!settings.midiEnabled) {
      setMidiDevices([])
      setMidiStatus('idle')
      return
    }

    let cancelled = false
    let access: MIDIAccess | null = null

    const handleMessage = (event: MIDIMessageEvent): void => {
      if (!event.data) return
      const [statusByte, note, velocity] = event.data
      if ((statusByte & 0xf0) !== 0x90 || velocity === 0) return
      const state = useAppStore.getState()
      if (state.midiLearnId) {
        state.updateSound(state.midiLearnId, { midiNote: note })
        state.setMidiLearn(null)
        state.addToast(translate('toast.midiAssigned', { note: noteName(note) }))
        return
      }
      const ordered = activeSetSounds(state)
      const sound =
        ordered.find((item) => item.midiNote === note) ??
        state.sounds.find((item) => item.midiNote === note)
      if (sound) triggerSound(sound.id)
    }

    const setup = async (): Promise<void> => {
      try {
        const midi = await navigator.requestMIDIAccess()
        if (cancelled) return
        access = midi
        const refresh = (): void => {
          const list: { id: string; name: string }[] = []
          midi.inputs.forEach((input) => {
            list.push({ id: input.id, name: input.name || 'MIDI' })
            input.onmidimessage =
              settings.midiInputId && input.id !== settings.midiInputId ? null : handleMessage
          })
          setMidiDevices(list)
          setMidiStatus(list.length > 0 ? 'ready' : 'idle')
        }
        refresh()
        midi.onstatechange = refresh
      } catch {
        if (!cancelled) setMidiStatus('unavailable')
      }
    }
    void setup()

    return () => {
      cancelled = true
      if (access) {
        access.onstatechange = null
        access.inputs.forEach((input) => {
          input.onmidimessage = null
        })
      }
    }
  }, [settings.midiEnabled, settings.midiInputId, triggerSound])

  useEffect(() => {
    void refreshDevices(false)
    const handler = (): void => {
      void refreshDevices(false)
    }
    navigator.mediaDevices?.addEventListener('devicechange', handler)
    return () => navigator.mediaDevices?.removeEventListener('devicechange', handler)
  }, [refreshDevices])

  useEffect(() => {
    if (!loaded) return
    let cancelled = false
    void window.cue.configureOsc(settings.oscEnabled, settings.oscPort).then((result) => {
      if (cancelled) return
      setOscStatus(result.ok ? (settings.oscEnabled ? 'on' : 'off') : 'error')
      if (!result.ok && result.error) {
        useAppStore
          .getState()
          .addToast(translate('toast.oscError', { message: result.error }), 'error')
      }
    })
    return () => {
      cancelled = true
    }
  }, [loaded, settings.oscEnabled, settings.oscPort])

  useEffect(() => {
    setSearch('')
  }, [activeSetId])

  const activeSet = sets.find((set) => set.id === activeSetId)
  const setSounds = useMemo<Sound[]>(() => {
    if (activeSetId === 'all') return sounds
    if (!activeSet) return []
    return activeSet.soundIds
      .map((id) => sounds.find((sound) => sound.id === id))
      .filter((sound): sound is Sound => Boolean(sound))
  }, [activeSetId, activeSet, sounds])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return setSounds
    return setSounds.filter(
      (sound) =>
        sound.name.toLowerCase().includes(query) ||
        sound.fileName.toLowerCase().includes(query) ||
        sound.note.toLowerCase().includes(query)
    )
  }, [search, setSounds])

  const layout: LayoutMode = activeSetId === 'all' ? settings.allLayout : activeSet?.layout ?? 'grid'
  const title = activeSetId === 'all' ? t('nav.all') : activeSet?.name ?? ''
  const subtitle = t(
    activeSetId === 'all' ? 'library.allSubtitle' : 'library.setSubtitle',
    { n: setSounds.length }
  )
  const selectedSound = sounds.find((sound) => sound.id === selectedSoundId) ?? null
  const trimSound = sounds.find((sound) => sound.id === trimEditorId) ?? null
  const hasQuery = search.trim().length > 0

  const handleDrop = useCallback(
    async (event: React.DragEvent): Promise<void> => {
      event.preventDefault()
      dragCounter.current = 0
      setDragging(false)
      const files = Array.from(event.dataTransfer.files)
      if (files.length === 0) return
      try {
        const paths = files.map((file) => window.cue.getPathForFile(file)).filter(Boolean)
        if (paths.length === 0) return
        const imported = await window.cue.filesFromPaths(paths)
        if (imported.length > 0) addImported(imported)
        else addToast(translate('toast.noAudio'), 'error')
      } catch {
        addToast(translate('toast.importError'), 'error')
      }
    },
    [addImported, addToast]
  )

  const playNext = (): void => {
    const ordered = filtered.length > 0 ? filtered : setSounds
    if (ordered.length === 0) return
    const lastId = lastPlayedRef.current
    const index = lastId ? ordered.findIndex((sound) => sound.id === lastId) : -1
    const next = ordered[index + 1] ?? ordered[0]
    if (!next) return
    selectSound(next.id)
    triggerSound(next.id)
  }

  const openCreateSet = (): void => {
    setNameDialog({ mode: 'create', value: t('setDialog.defaultName') })
  }

  const openRenameSet = (setId: string): void => {
    const set = sets.find((item) => item.id === setId)
    if (!set) return
    setNameDialog({ mode: 'rename', id: setId, value: set.name })
  }

  const submitName = (value: string): void => {
    if (!nameDialog) return
    if (nameDialog.mode === 'create') {
      createSet(value)
      addToast(translate('toast.setCreated'))
    } else if (nameDialog.id) {
      renameSet(nameDialog.id, value)
    }
    setNameDialog(null)
  }

  const requestDeleteSet = (setId: string): void => {
    setConfirmDialog({
      title: t('confirm.deleteSetTitle'),
      message: t('confirm.deleteSetMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        deleteSet(setId)
        addToast(translate('toast.setDeleted'))
        setConfirmDialog(null)
      }
    })
  }

  const requestDeleteSound = (soundId: string): void => {
    setConfirmDialog({
      title: t('confirm.deleteSoundTitle'),
      message: t('confirm.deleteSoundMessage'),
      confirmLabel: t('common.remove'),
      onConfirm: () => {
        removeSound(soundId)
        addToast(translate('toast.soundDeleted'))
        setConfirmDialog(null)
      }
    })
  }

  const revealSound = (soundId: string): void => {
    const sound = useAppStore.getState().sounds.find((item) => item.id === soundId)
    if (sound) void window.cue.revealFile(sound.path)
  }

  if (!loaded) {
    return (
      <div className="splash">
        <div className="splash-mark">▶</div>
        <div className="splash-name">Cue</div>
      </div>
    )
  }

  return (
    <div
      className="app"
      onDragEnter={(event) => {
        event.preventDefault()
        dragCounter.current += 1
        setDragging(true)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        event.preventDefault()
        dragCounter.current = Math.max(0, dragCounter.current - 1)
        if (dragCounter.current === 0) setDragging(false)
      }}
      onDrop={(event) => void handleDrop(event)}
    >
      <div className="drag-strip" />
      <Sidebar onNewSet={openCreateSet} onRenameSet={openRenameSet} />

      <div className="workspace">
        <Toolbar
          title={title}
          subtitle={subtitle}
          layout={layout}
          onLayout={setLayout}
          search={search}
          onSearch={setSearch}
          searchRef={searchRef}
          onImport={() => void importFiles()}
          onImportFolder={() => void importFolder()}
        />

        <div className="workspace-body">
          <main className="main-area">
            <div className={`content-scroll ${layout === 'list' ? 'is-list' : ''}`}>
              {filtered.length === 0 ? (
                <EmptyState
                  hasQuery={hasQuery}
                  onImport={() => void importFiles()}
                  onImportFolder={() => void importFolder()}
                />
              ) : layout === 'list' ? (
                <ShowList
                  sounds={filtered}
                  selectedId={selectedSoundId}
                  autoAdvance={activeSet?.autoAdvance ?? false}
                  showAutoAdvance={activeSetId !== 'all'}
                  canReorder={!hasQuery && sets.some((set) => set.id === activeSetId)}
                  onAutoAdvance={(value) => {
                    if (activeSet) setAutoAdvance(activeSet.id, value)
                  }}
                  onPlayNext={playNext}
                  onTrigger={triggerSound}
                  onSelect={selectSound}
                  onReorder={(from, to) => {
                    if (!hasQuery) useAppStore.getState().reorderSet(activeSetId, from, to)
                  }}
                />
              ) : (
                <SoundGrid
                  sounds={filtered}
                  selectedId={selectedSoundId}
                  onTrigger={triggerSound}
                  onSelect={selectSound}
                />
              )}
            </div>
          </main>

          {selectedSound ? (
            <Inspector
              sound={selectedSound}
              devices={devices}
              midiDevices={midiDevices}
              midiLearnId={midiLearnId}
              onClose={() => selectSound(null)}
              onEditTrim={() => openTrim(selectedSound.id)}
              onReveal={() => void window.cue.revealFile(selectedSound.path)}
              onDelete={() => requestDeleteSound(selectedSound.id)}
              onRefreshDevices={() => void refreshDevices(false)}
            />
          ) : null}
        </div>

        <Footer />
      </div>

      {onboardingOpen ? <Onboarding /> : null}

      {settingsOpen ? (
        <SettingsModal
          devices={devices}
          midiDevices={midiDevices}
          midiStatus={midiStatus}
          oscStatus={oscStatus}
          version={version}
          onClose={closeSettings}
          onRefreshDevices={refreshDevices}
          onRequestAccess={requestAccess}
        />
      ) : null}

      {trimSound ? <TrimEditor sound={trimSound} onClose={closeTrim} /> : null}

      {nameDialog ? (
        <NameDialog
          title={
            nameDialog.mode === 'create' ? t('setDialog.newTitle') : t('setDialog.renameTitle')
          }
          initialValue={nameDialog.value}
          confirmLabel={
            nameDialog.mode === 'create' ? t('setDialog.create') : t('setDialog.rename')
          }
          onCancel={() => setNameDialog(null)}
          onSubmit={submitName}
        />
      ) : null}

      {confirmDialog ? (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          onCancel={() => setConfirmDialog(null)}
          onConfirm={confirmDialog.onConfirm}
        />
      ) : null}

      <ContextMenu
        onTrigger={triggerSound}
        onStop={(id) => engine.stop(id)}
        onEdit={(id) => {
          selectSound(id)
          openTrim(id)
        }}
        onReveal={revealSound}
        onDeleteSound={requestDeleteSound}
        onRenameSet={openRenameSet}
        onDeleteSet={requestDeleteSet}
      />

      <Toasts />

      {dragging ? (
        <div className="drop-overlay">
          <div className="drop-card">
            <Download size={34} />
            <span>{t('empty.drop')}</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}