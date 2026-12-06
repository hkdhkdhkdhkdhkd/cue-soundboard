import { useEffect, useState } from 'react'
import {
  BookOpen,
  Check,
  Download,
  Info,
  Keyboard,
  Music2,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
  X
} from 'lucide-react'
import type { LanguageSetting, ThemeMode, UpdateInfo } from '@shared/types'
import { RELEASES } from '@shared/changelog'
import { useLang, useT } from '../i18n'
import { useAppStore } from '../store'
import { clamp, isMacPlatform } from '../utils'
import { Modal, Segmented, ShortcutRecorder, Switch } from './UI'

type Tab = 'general' | 'audio' | 'shortcuts' | 'controls' | 'about'

type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'current'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'error'

export function SettingsModal({
  devices,
  midiDevices,
  midiStatus,
  oscStatus,
  version,
  onClose,
  onRefreshDevices,
  onRequestAccess
}: {
  devices: MediaDeviceInfo[]
  midiDevices: { id: string; name: string }[]
  midiStatus: 'idle' | 'ready' | 'unavailable'
  oscStatus: 'off' | 'on' | 'error'
  version: string
  onClose: () => void
  onRefreshDevices: (request: boolean) => Promise<boolean>
  onRequestAccess: () => Promise<boolean>
}): JSX.Element {
  const t = useT()
  const lang = useLang()
  const settings = useAppStore((state) => state.settings)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const openOnboarding = useAppStore((state) => state.openOnboarding)
  const [tab, setTab] = useState<Tab>('general')
  const [requesting, setRequesting] = useState(false)
  const [accessState, setAccessState] = useState<'idle' | 'granted' | 'denied'>('idle')
  const [portText, setPortText] = useState(String(settings.oscPort))
  const [feedText, setFeedText] = useState(settings.updateFeedUrl)
  const [updatePhase, setUpdatePhase] = useState<UpdatePhase>('idle')
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null)
  const [updateError, setUpdateError] = useState('no-feed')
  const [updateProgress, setUpdateProgress] = useState(0)
  const [updatePath, setUpdatePath] = useState('')

  useEffect(() => {
    setPortText(String(settings.oscPort))
  }, [settings.oscPort])

  useEffect(() => {
    setFeedText(settings.updateFeedUrl)
  }, [settings.updateFeedUrl])

  useEffect(() => window.cue.onUpdateProgress((progress) => setUpdateProgress(progress.percent)), [])

  const commitPort = (): void => {
    const parsed = Number.parseInt(portText, 10)
    const next = Number.isFinite(parsed) ? clamp(parsed, 1024, 65535) : 9000
    setPortText(String(next))
    if (next !== settings.oscPort) updateSettings({ oscPort: next })
  }

  const requestAccess = async (): Promise<void> => {
    setRequesting(true)
    try {
      const granted = await onRequestAccess()
      setAccessState(granted ? 'granted' : 'denied')
    } finally {
      setRequesting(false)
    }
  }

  const commitFeed = (): void => {
    const next = feedText.trim()
    setFeedText(next)
    if (next !== settings.updateFeedUrl) updateSettings({ updateFeedUrl: next })
  }

  const updateErrorMessage = (code: string): string => {
    if (code.startsWith('http-')) return t('update.error.http', { code: code.slice(5) })
    const keys: Record<string, string> = {
      'no-feed': 'update.error.noFeed',
      'invalid-url': 'update.error.invalidUrl',
      'invalid-manifest': 'update.error.invalidManifest',
      'no-release': 'update.error.noRelease',
      network: 'update.error.network',
      'no-build': 'update.error.noBuild',
      checksum: 'update.error.checksum',
      unsupported: 'update.error.unsupported',
      missing: 'update.error.missing',
      'open-failed': 'update.error.openFailed',
      'too-large': 'update.error.tooLarge',
      'write-failed': 'update.error.writeFailed'
    }
    return keys[code] ? t(keys[code]) : t('update.error.generic')
  }

  const handleCheckUpdates = async (): Promise<void> => {
    const feed = settings.updateFeedUrl.trim()
    setUpdateProgress(0)
    setUpdatePath('')
    if (!feed) {
      setUpdatePhase('error')
      setUpdateError('no-feed')
      return
    }
    setUpdatePhase('checking')
    setUpdateError('')
    const result = await window.cue
      .checkUpdates(feed, version || '0.0.0')
      .catch(() => null)
    if (!result) {
      setUpdatePhase('error')
      setUpdateError('network')
      return
    }
    if (!result.ok) {
      setUpdatePhase('error')
      setUpdateError(result.error ?? 'generic')
      return
    }
    if (!result.available) {
      setUpdateInfo(null)
      setUpdatePhase('current')
      return
    }
    setUpdateInfo(result.latest ?? null)
    setUpdatePhase('available')
  }

  const handleDownload = async (): Promise<void> => {
    if (!updateInfo?.url) {
      setUpdatePhase('error')
      setUpdateError('no-build')
      return
    }
    setUpdatePhase('downloading')
    setUpdateProgress(0)
    const result = await window.cue.downloadUpdate({
      url: updateInfo.url,
      fileName: updateInfo.fileName,
      size: updateInfo.size,
      sha256: updateInfo.sha256
    })
    if (!result.ok || !result.path) {
      setUpdatePhase('error')
      setUpdateError(result.error ?? 'generic')
      return
    }
    setUpdatePath(result.path)
    setUpdatePhase('ready')
  }

  const handleInstall = async (): Promise<void> => {
    if (!updatePath) return
    const result = await window.cue.installUpdate(updatePath)
    if (!result.ok) {
      setUpdatePhase('error')
      setUpdateError(result.error ?? 'generic')
    }
  }

  const updateNotes = ((): string[] => {
    const notes = updateInfo?.notes
    if (!notes) return []
    if (Array.isArray(notes)) return notes
    return notes[lang] ?? Object.values(notes)[0] ?? []
  })()

  const tabs: { id: Tab; label: string; icon: JSX.Element }[] = [
    { id: 'general', label: t('settings.general'), icon: <SlidersHorizontal size={15} /> },
    { id: 'audio', label: t('settings.audio'), icon: <Volume2 size={15} /> },
    { id: 'shortcuts', label: t('settings.shortcuts'), icon: <Keyboard size={15} /> },
    { id: 'controls', label: t('settings.controls'), icon: <Radio size={15} /> },
    { id: 'about', label: t('settings.about'), icon: <Info size={15} /> }
  ]

  return (
    <Modal onClose={onClose} className="settings-modal">
      <div className="settings-sidebar">
        <div className="settings-title">{t('settings.title')}</div>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`settings-tab ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="settings-main">
        <div className="settings-header">
          <h2>{tabs.find((item) => item.id === tab)?.label}</h2>
          <button type="button" className="icon-button" onClick={onClose} title={t('common.close')}>
            <X size={16} />
          </button>
        </div>

        <div className="settings-content">
          {tab === 'general' ? (
            <>
              <div className="settings-group">
                <div className="settings-group-label">{t('settings.language')}</div>
                <Segmented
                  value={settings.language}
                  onChange={(value: LanguageSetting) => updateSettings({ language: value })}
                  options={[
                    { value: 'system', label: t('settings.languageSystem') },
                    { value: 'zh', label: '简体中文' },
                    { value: 'en', label: 'English' }
                  ]}
                />
              </div>

              <div className="settings-group">
                <div className="settings-group-label">{t('settings.theme')}</div>
                <Segmented
                  value={settings.theme}
                  onChange={(value: ThemeMode) => updateSettings({ theme: value })}
                  options={[
                    { value: 'system', label: t('settings.themeSystem') },
                    { value: 'light', label: t('settings.themeLight') },
                    { value: 'dark', label: t('settings.themeDark') }
                  ]}
                />
              </div>

              <div className="settings-note">
                <Check size={13} />
                <span>{t('settings.aboutFeature4')}</span>
              </div>
            </>
          ) : null}

          {tab === 'audio' ? (
            <>
              <div className="settings-group">
                <div className="settings-group-label">{t('settings.defaultOutput')}</div>
                <div className="settings-inline">
                  <select
                    className="settings-select"
                    value={settings.defaultOutputId ?? ''}
                    onChange={(event) =>
                      updateSettings({ defaultOutputId: event.target.value || null })
                    }
                  >
                    <option value="">{t('inspector.systemDefault')}</option>
                    {devices.map((device, index) => (
                      <option key={device.deviceId || index} value={device.deviceId}>
                        {device.label || t('settings.outputN', { n: index + 1 })}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void onRefreshDevices(false)}
                  >
                    {t('settings.refresh')}
                  </button>
                </div>
                <p className="settings-hint">
                  {devices.length === 0 ? t('settings.noDevices') : t('settings.devicesHint')}
                </p>
              </div>

              <div className="settings-group">
                <div className="settings-group-label">{t('settings.askPermission')}</div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void requestAccess()}
                  disabled={requesting}
                >
                  {requesting ? t('settings.requesting') : t('settings.askPermission')}
                </button>
                {accessState !== 'idle' ? (
                  <p className={`settings-hint ${accessState === 'denied' ? 'is-error' : 'is-ok'}`}>
                    {accessState === 'granted'
                      ? t('settings.deviceAccessGranted')
                      : t('settings.deviceAccessDenied')}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}

          {tab === 'shortcuts' ? (
            <>
              <div className="settings-row">
                <div>
                  <div className="settings-row-title">{t('settings.enableGlobal')}</div>
                  <p className="settings-hint">{t('settings.shortcutsHint')}</p>
                </div>
                <Switch
                  checked={settings.enableGlobalShortcuts}
                  onChange={(value) => updateSettings({ enableGlobalShortcuts: value })}
                />
              </div>

              <div className="settings-row">
                <div>
                  <div className="settings-row-title">{t('settings.stopAll')}</div>
                  <p className="settings-hint">{isMacPlatform() ? '⌘ ⇧ Space' : 'Ctrl + Shift + Space'}</p>
                </div>
                <ShortcutRecorder
                  value={settings.stopAllHotkey}
                  onChange={(value) => updateSettings({ stopAllHotkey: value })}
                />
              </div>
            </>
          ) : null}

          {tab === 'controls' ? (
            <>
              <div className="settings-row">
                <div>
                  <div className="settings-row-title">{t('settings.enableMidi')}</div>
                  <p className="settings-hint">
                    {midiStatus === 'unavailable'
                      ? t('midi.none')
                      : midiDevices.length > 0
                        ? t('midi.connected', { n: midiDevices.length })
                        : t('midi.none')}
                  </p>
                </div>
                <Switch
                  checked={settings.midiEnabled}
                  onChange={(value) => updateSettings({ midiEnabled: value })}
                />
              </div>

              <div className="settings-group">
                <div className="settings-group-label">{t('settings.midiInput')}</div>
                <select
                  className="settings-select full"
                  value={settings.midiInputId ?? ''}
                  onChange={(event) =>
                    updateSettings({ midiInputId: event.target.value || null })
                  }
                  disabled={!settings.midiEnabled}
                >
                  <option value="">{t('settings.midiAll')}</option>
                  {midiDevices.map((device) => (
                    <option key={device.id} value={device.id}>
                      {device.name}
                    </option>
                  ))}
                </select>
                <p className="settings-hint">{t('settings.midiHint')}</p>
              </div>

              <div className="settings-divider" />

              <div className="settings-row">
                <div>
                  <div className="settings-row-title">{t('settings.enableOsc')}</div>
                  <p className={`settings-hint ${oscStatus === 'error' ? 'is-error' : oscStatus === 'on' ? 'is-ok' : ''}`}>
                    {oscStatus === 'on'
                      ? t('settings.oscRunning')
                      : oscStatus === 'error'
                        ? t('settings.oscFailed')
                        : t('settings.oscStopped')}
                  </p>
                </div>
                <Switch
                  checked={settings.oscEnabled}
                  onChange={(value) => updateSettings({ oscEnabled: value })}
                />
              </div>

              <div className="settings-group">
                <div className="settings-group-label">{t('settings.oscPort')}</div>
                <input
                  className="settings-input"
                  type="number"
                  min={1024}
                  max={65535}
                  value={portText}
                  onChange={(event) => setPortText(event.target.value)}
                  onBlur={commitPort}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitPort()
                  }}
                  disabled={!settings.oscEnabled}
                />
                <p className="settings-hint">{t('settings.oscHint')}</p>
              </div>
            </>
          ) : null}

          {tab === 'about' ? (
            <div className="about-panel">
              <div className="about-mark" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <h3>Cue</h3>
              <p className="about-version">{t('settings.version', { version })}</p>
              <p className="about-desc">{t('settings.aboutDesc')}</p>
              <ul className="about-features">
                <li>{t('settings.aboutFeature1')}</li>
                <li>{t('settings.aboutFeature2')}</li>
                <li>{t('settings.aboutFeature3')}</li>
                <li>{t('settings.aboutFeature4')}</li>
              </ul>
              <div className="about-platforms">
                <span>{t('settings.mac')}</span>
                <span>{t('settings.win')}</span>
              </div>

              <div className="about-credits">
                <div className="credit-row">
                  <span>{t('settings.author')}</span>
                  <strong>郝科东</strong>
                </div>
                <div className="credit-row">
                  <span>{t('settings.visualDesign')}</span>
                  <strong>郝科东</strong>
                </div>
                <div className="credit-actions">
                  <a
                    className="credit-douyin"
                    href="https://v.douyin.com/m4IlhKdTqsc/"
                    onClick={(event) => {
                      event.preventDefault()
                      void window.cue.openExternal('https://v.douyin.com/m4IlhKdTqsc/')
                    }}
                  >
                    <Music2 size={12} />
                    {t('settings.douyin')} · @郝科东
                  </a>
                  <button
                    type="button"
                    className="secondary-button about-tutorial"
                    onClick={openOnboarding}
                  >
                    <BookOpen size={12} />
                    {t('settings.reopenTutorial')}
                  </button>
                </div>
              </div>

              <div className="update-card">
                <div className="update-head">
                  <div>
                    <div className="update-title">{t('settings.updates')}</div>
                    <div className="update-sub">
                      {t('settings.currentVersion', { version })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void handleCheckUpdates()}
                    disabled={updatePhase === 'checking' || updatePhase === 'downloading'}
                  >
                    <RefreshCw
                      size={13}
                      className={updatePhase === 'checking' ? 'is-spinning' : ''}
                    />
                    {updatePhase === 'checking'
                      ? t('settings.checking')
                      : t('settings.checkUpdates')}
                  </button>
                </div>

                {updatePhase === 'idle' ? (
                  <p className="update-status">{t('settings.updateHint')}</p>
                ) : null}

                {updatePhase === 'current' ? (
                  <p className="update-status is-ok">{t('settings.upToDate')}</p>
                ) : null}

                {updatePhase === 'available' && updateInfo ? (
                  <>
                    <p className="update-status is-strong">
                      {t('settings.updateAvailable', { version: updateInfo.version })}
                      {updateInfo.date ? ` · ${updateInfo.date}` : ''}
                    </p>
                    {updateNotes.length > 0 ? (
                      <ul className="update-notes">
                        {updateNotes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    ) : null}
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleDownload()}
                    >
                      <Download size={13} />
                      {t('settings.updateDownload')}
                    </button>
                  </>
                ) : null}

                {updatePhase === 'downloading' ? (
                  <div className="update-progress-block">
                    <div className="update-progress">
                      <span style={{ width: `${updateProgress}%` }} />
                    </div>
                    <p className="update-status">
                      {t('settings.updateDownloading', { percent: updateProgress })}
                    </p>
                  </div>
                ) : null}

                {updatePhase === 'ready' ? (
                  <>
                    <p className="update-status is-ok">{t('settings.updateReady')}</p>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => void handleInstall()}
                    >
                      {t('settings.updateInstall')}
                    </button>
                  </>
                ) : null}

                {updatePhase === 'error' ? (
                  <p className="update-status is-error">{updateErrorMessage(updateError)}</p>
                ) : null}

                <div className="update-toggle">
                  <div>
                    <div className="update-option-title">{t('settings.autoCheck')}</div>
                    <p className="update-option-hint">{t('settings.autoCheckHint')}</p>
                  </div>
                  <Switch
                    checked={settings.autoCheckUpdates}
                    onChange={(value) => updateSettings({ autoCheckUpdates: value })}
                  />
                </div>

                <div className="update-feed">
                  <div className="update-option-title">{t('settings.updateFeed')}</div>
                  <input
                    className="settings-input"
                    value={feedText}
                    placeholder="https://example.com/cue/latest.json"
                    spellCheck={false}
                    onChange={(event) => setFeedText(event.target.value)}
                    onBlur={commitFeed}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        commitFeed()
                        event.currentTarget.blur()
                      }
                    }}
                  />
                  <p className="update-option-hint">{t('settings.updateFeedHint')}</p>
                </div>
              </div>

              <div className="about-releases">
                <div className="about-releases-head">
                  <span>{t('settings.releaseNotes')}</span>
                  <span>{t('settings.updated', { date: RELEASES[0].date })}</span>
                </div>
                {RELEASES.map((release, index) => (
                  <div className="release" key={release.version}>
                    <div className="release-head">
                      <span className="release-version">v{release.version}</span>
                      <span className="release-date">{release.date}</span>
                      {index === 0 ? (
                        <span className="release-latest">{t('settings.latest')}</span>
                      ) : null}
                    </div>
                    <ul className="release-changes">
                      {release.changes.map((change) => (
                        <li key={change.en}>{change[lang]}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}