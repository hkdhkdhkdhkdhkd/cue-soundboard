import {
  Check,
  FolderOpen,
  Keyboard,
  Music2,
  RefreshCw,
  Trash2,
  Waves,
  X
} from 'lucide-react'
import type { Sound } from '@shared/types'
import { useT } from '../i18n'
import { useAppStore } from '../store'
import { EMOJIS, formatTime, noteName, TONES } from '../utils'
import { ShortcutRecorder } from './UI'

export function Inspector({
  sound,
  devices,
  midiDevices,
  midiLearnId,
  onClose,
  onEditTrim,
  onReveal,
  onDelete,
  onRefreshDevices
}: {
  sound: Sound
  devices: MediaDeviceInfo[]
  midiDevices: { id: string; name: string }[]
  midiLearnId: string | null
  onClose: () => void
  onEditTrim: () => void
  onReveal: () => void
  onDelete: () => void
  onRefreshDevices: () => void
}): JSX.Element {
  const t = useT()
  const sets = useAppStore((state) => state.sets)
  const activeSetId = useAppStore((state) => state.activeSetId)
  const updateSound = useAppStore((state) => state.updateSound)
  const toggleSoundInSet = useAppStore((state) => state.toggleSoundInSet)
  const removeSoundFromSet = useAppStore((state) => state.removeSoundFromSet)
  const setMidiLearn = useAppStore((state) => state.setMidiLearn)

  const trimEnd = sound.trimEnd > 0 ? sound.trimEnd : sound.duration
  const learning = midiLearnId === sound.id
  const activeSet = sets.find((set) => set.id === activeSetId)
  const inActiveSet = activeSet ? activeSet.soundIds.includes(sound.id) : false

  return (
    <aside className="inspector">
      <div className="inspector-header">
        <div className="inspector-heading">
          <span className="inspector-emoji" data-tone={sound.tone}>
            {sound.emoji}
          </span>
          <div className="inspector-title-block">
            <div className="inspector-eyebrow">{t('inspector.title')}</div>
            <input
              className="inspector-name"
              value={sound.name}
              onChange={(event) => updateSound(sound.id, { name: event.target.value })}
              spellCheck={false}
            />
          </div>
        </div>
        <button type="button" className="icon-button" onClick={onClose} title={t('inspector.close')}>
          <X size={16} />
        </button>
      </div>

      <div className="inspector-body">
        <section className="inspector-section">
          <div className="section-label">{t('inspector.emoji')}</div>
          <div className="emoji-row">
            <input
              className="emoji-input"
              value={sound.emoji}
              maxLength={8}
              onChange={(event) => updateSound(sound.id, { emoji: event.target.value })}
            />
            <div className="emoji-quick">
              {EMOJIS.slice(0, 10).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={sound.emoji === emoji ? 'is-active' : ''}
                  onClick={() => updateSound(sound.id, { emoji })}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="inspector-section">
          <div className="section-label">{t('inspector.tone')}</div>
          <div className="tone-row">
            {TONES.map((tone) => (
              <button
                key={tone}
                type="button"
                data-tone={tone}
                className={`tone-swatch ${sound.tone === tone ? 'is-active' : ''}`}
                onClick={() => updateSound(sound.id, { tone })}
                aria-label={tone}
              >
                {sound.tone === tone ? <Check size={11} /> : null}
              </button>
            ))}
          </div>
        </section>

        <section className="inspector-section">
          <div className="section-label">{t('inspector.sets')}</div>
          {sets.length === 0 ? (
            <div className="muted-text">{t('inspector.noSets')}</div>
          ) : (
            <div className="set-check-list">
              {sets.map((set) => {
                const checked = set.soundIds.includes(sound.id)
                return (
                  <button
                    key={set.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    className={`set-check ${checked ? 'is-checked' : ''}`}
                    onClick={() => toggleSoundInSet(set.id, sound.id)}
                  >
                    <span className="set-check-box">{checked ? <Check size={10} /> : null}</span>
                    <span>{set.name}</span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <section className="inspector-section">
          <div className="section-label">{t('inspector.playback')}</div>

          <div className="field-row">
            <span className="field-label">{t('inspector.volume')}</span>
            <div className="field-control slider-control">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={sound.volume}
                onChange={(event) => updateSound(sound.id, { volume: Number(event.target.value) })}
              />
              <span className="field-value">{Math.round(sound.volume * 100)}%</span>
            </div>
          </div>

          <div className="field-row">
            <span className="field-label">{t('inspector.triggerMode')}</span>
            <span className="field-value">{t('inspector.toggle')}</span>
          </div>

          <div className="field-row">
            <span className="field-label">{t('inspector.loop')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={sound.loop}
              className={`switch ${sound.loop ? 'is-on' : ''}`}
              onClick={() => updateSound(sound.id, { loop: !sound.loop })}
            >
              <span className="switch-knob" />
            </button>
          </div>

          <div className="field-row">
            <span className="field-label">{t('inspector.fadeIn')}</span>
            <div className="field-control number-control">
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={sound.fadeIn}
                onChange={(event) =>
                  updateSound(sound.id, { fadeIn: Math.max(0, Math.min(10, Number(event.target.value) || 0)) })
                }
              />
              <span className="field-unit">{t('inspector.seconds')}</span>
            </div>
          </div>

          <div className="field-row">
            <span className="field-label">{t('inspector.fadeOut')}</span>
            <div className="field-control number-control">
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={sound.fadeOut}
                onChange={(event) =>
                  updateSound(sound.id, { fadeOut: Math.max(0, Math.min(10, Number(event.target.value) || 0)) })
                }
              />
              <span className="field-unit">{t('inspector.seconds')}</span>
            </div>
          </div>

          <div className="field-row">
            <span className="field-label">{t('inspector.output')}</span>
            <div className="field-control select-control">
              <select
                value={sound.outputDeviceId ?? ''}
                onChange={(event) =>
                  updateSound(sound.id, { outputDeviceId: event.target.value || null })
                }
              >
                <option value="">{t('inspector.systemDefault')}</option>
                {devices.map((device, index) => (
                  <option key={device.deviceId || index} value={device.deviceId}>
                    {device.label || `Output ${index + 1}`}
                  </option>
                ))}
                {sound.outputDeviceId && !devices.some((device) => device.deviceId === sound.outputDeviceId) ? (
                  <option value={sound.outputDeviceId}>Output</option>
                ) : null}
              </select>
              <button type="button" className="icon-button tiny" onClick={onRefreshDevices} title={t('settings.refresh')}>
                <RefreshCw size={12} />
              </button>
            </div>
          </div>
        </section>

        <section className="inspector-section">
          <div className="section-label">{t('inspector.trigger')}</div>

          <div className="field-block">
            <span className="field-label">
              <Keyboard size={12} />
              {t('inspector.hotkey')}
            </span>
            <ShortcutRecorder
              value={sound.hotkey}
              onChange={(value) => updateSound(sound.id, { hotkey: value })}
            />
            <p className="field-hint">{t('inspector.hotkeyHint')}</p>
          </div>

          <div className="field-row">
            <span className="field-label">
              <Music2 size={12} />
              {t('inspector.midi')}
            </span>
            <div className="field-control midi-control">
              <span className={`midi-value ${learning ? 'is-learning' : ''}`}>
                {learning
                  ? t('inspector.midiListening')
                  : sound.midiNote !== null
                    ? `${noteName(sound.midiNote)} · ${sound.midiNote}`
                    : t('inspector.midiNone')}
              </span>
              <button
                type="button"
                className={`mini-button ${learning ? 'is-active' : ''}`}
                onClick={() => setMidiLearn(learning ? null : sound.id)}
                disabled={midiDevices.length === 0}
              >
                {t('inspector.midiLearn')}
              </button>
              {sound.midiNote !== null ? (
                <button
                  type="button"
                  className="mini-button"
                  onClick={() => updateSound(sound.id, { midiNote: null })}
                >
                  {t('inspector.midiClear')}
                </button>
              ) : null}
            </div>
          </div>
        </section>

        <section className="inspector-section">
          <div className="section-label">{t('inspector.note')}</div>
          <textarea
            className="note-input"
            value={sound.note}
            placeholder={t('inspector.notePlaceholder')}
            rows={2}
            onChange={(event) => updateSound(sound.id, { note: event.target.value })}
          />
        </section>

        <section className="inspector-section">
          <div className="section-label">{t('inspector.audio')}</div>
          <div className="field-row">
            <span className="field-label">{t('inspector.duration')}</span>
            <span className="field-value mono">
              {sound.duration > 0 ? formatTime(sound.duration, true) : '—'}
            </span>
          </div>
          <div className="field-row">
            <span className="field-label">
              <Waves size={12} />
              {t('inspector.trim')}
            </span>
            <span className="field-value mono">
              {sound.trimStart > 0 || sound.trimEnd > 0
                ? `${formatTime(sound.trimStart, true)} – ${formatTime(trimEnd, true)}`
                : t('inspector.fullLength')}
            </span>
          </div>
          <button type="button" className="secondary-button full" onClick={onEditTrim}>
            <Waves size={14} />
            <span>{t('inspector.editWaveform')}</span>
          </button>
          <button type="button" className="ghost-button full" onClick={onReveal}>
            <FolderOpen size={14} />
            <span>{t('inspector.reveal')}</span>
          </button>
          {inActiveSet ? (
            <button
              type="button"
              className="ghost-button full"
              onClick={() => activeSet && removeSoundFromSet(activeSet.id, sound.id)}
            >
              <span>{t('inspector.removeFromSet')}</span>
            </button>
          ) : null}
          <button type="button" className="danger-button full" onClick={onDelete}>
            <Trash2 size={14} />
            <span>{t('inspector.delete')}</span>
          </button>
        </section>
      </div>
    </aside>
  )
}