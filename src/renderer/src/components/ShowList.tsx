import { useState } from 'react'
import { GripVertical, ListMusic, Play, SkipForward, Square } from 'lucide-react'
import type { Sound } from '@shared/types'
import { engine, useEngineVersion } from '../audio'
import { useT } from '../i18n'
import { useAppStore } from '../store'
import { formatHotkey, formatTime } from '../utils'
import { Switch } from './UI'

export function ShowList({
  sounds,
  selectedId,
  autoAdvance,
  showAutoAdvance,
  canReorder,
  onAutoAdvance,
  onPlayNext,
  onTrigger,
  onSelect,
  onReorder
}: {
  sounds: Sound[]
  selectedId: string | null
  autoAdvance: boolean
  showAutoAdvance: boolean
  canReorder: boolean
  onAutoAdvance: (value: boolean) => void
  onPlayNext: () => void
  onTrigger: (id: string) => void
  onSelect: (id: string) => void
  onReorder: (from: number, to: number) => void
}): JSX.Element {
  useEngineVersion()
  const t = useT()
  const setContextMenu = useAppStore((state) => state.setContextMenu)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const playing = sounds.find((sound) => engine.getStatus(sound.id).playing)

  return (
    <div className="show-list">
      <div className="show-transport">
        <button type="button" className="primary-button" onClick={onPlayNext}>
          <SkipForward size={15} />
          <span>{t('list.playNext')}</span>
        </button>
        <button type="button" className="secondary-button" onClick={() => engine.stopAll()}>
          <Square size={13} fill="currentColor" />
          <span>{t('list.stop')}</span>
        </button>
        {showAutoAdvance ? (
          <label className="inline-toggle">
            <Switch checked={autoAdvance} onChange={onAutoAdvance} label={t('list.autoAdvance')} />
            <span>{t('list.autoAdvance')}</span>
          </label>
        ) : null}
        <span className="transport-now">
          {playing ? (
            <>
              <span className="live-dot" />
              {t('list.nowPlaying', { name: playing.name })}
            </>
          ) : (
            <span className="transport-idle">
              <ListMusic size={13} />
              {sounds.length}
            </span>
          )}
        </span>
      </div>

      <div className="show-table">
        <div className="show-head">
          <span />
          <span>{t('list.columnSound')}</span>
          <span>{t('list.columnNote')}</span>
          <span>{t('list.columnHotkey')}</span>
          <span className="align-right">{t('list.columnDuration')}</span>
          <span />
        </div>

        {sounds.map((sound, index) => {
          const status = engine.getStatus(sound.id)
          return (
            <div
              key={sound.id}
              className={`show-row ${selectedId === sound.id ? 'is-selected' : ''} ${
                status.playing ? 'is-playing' : ''
              } ${overIndex === index ? 'is-drop-target' : ''}`}
              draggable={canReorder}
              onDragStart={() => setDragIndex(index)}
              onDragEnd={() => {
                setDragIndex(null)
                setOverIndex(null)
              }}
              onDragOver={(event) => {
                if (!canReorder) return
                event.preventDefault()
                setOverIndex(index)
              }}
              onDrop={(event) => {
                if (!canReorder) return
                event.preventDefault()
                if (dragIndex !== null) onReorder(dragIndex, index)
                setDragIndex(null)
                setOverIndex(null)
              }}
              onClick={() => {
                onSelect(sound.id)
                onTrigger(sound.id)
              }}
              onContextMenu={(event) => {
                event.preventDefault()
                setContextMenu({ x: event.clientX, y: event.clientY, kind: 'sound', id: sound.id })
              }}
            >
              <span className="row-grip">
                {canReorder ? <GripVertical size={13} /> : <span className="row-index">{index + 1}</span>}
              </span>

              <span className="row-sound">
                <span className="row-emoji" data-tone={sound.tone}>
                  {sound.emoji}
                </span>
                <span className="row-name">{sound.name}</span>
                {status.playing ? (
                  <span className="equalizer small" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : null}
              </span>

              <span className="row-note">{sound.note || <span className="muted-text">{t('list.noNote')}</span>}</span>

              <span className="row-hotkey">
                {sound.hotkey ? <kbd>{formatHotkey(sound.hotkey)}</kbd> : <span className="muted-text">—</span>}
              </span>

              <span className="row-duration align-right">
                {sound.duration > 0 ? formatTime(sound.duration) : '—'}
              </span>

              <span className="row-action">
                <button
                  type="button"
                  className={`row-play ${status.playing ? 'is-playing' : ''}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    onSelect(sound.id)
                    if (status.playing) engine.stop(sound.id)
                    else onTrigger(sound.id)
                  }}
                  aria-label={status.playing ? t('tile.stop') : t('tile.play')}
                >
                  {status.playing ? <Square size={11} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                </button>
              </span>

              {status.playing ? (
                <span className="row-progress" style={{ width: `${Math.round(status.progress * 100)}%` }} />
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}