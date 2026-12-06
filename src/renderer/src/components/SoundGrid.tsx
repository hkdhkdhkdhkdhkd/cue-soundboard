import { useMemo } from 'react'
import type { Sound } from '@shared/types'
import { engine, useEngineVersion } from '../audio'
import { useAppStore } from '../store'
import { formatHotkey, formatTime } from '../utils'

function seededBars(seed: string, count = 26): number[] {
  let hash = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  const bars: number[] = []
  for (let index = 0; index < count; index += 1) {
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
    const value = ((hash >>> 8) % 1000) / 1000
    bars.push(0.18 + value * 0.82)
  }
  return bars
}

function MiniWave({ seed }: { seed: string }): JSX.Element {
  const bars = useMemo(() => seededBars(seed), [seed])
  const width = 120
  const gap = 2.2
  const barWidth = width / bars.length - gap

  return (
    <svg className="mini-wave" viewBox={`0 0 ${width} 32`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((bar, index) => {
        const height = Math.max(2, bar * 30)
        return (
          <rect
            key={index}
            x={index * (barWidth + gap)}
            y={(32 - height) / 2}
            width={barWidth}
            height={height}
            rx={barWidth / 2}
          />
        )
      })}
    </svg>
  )
}

function SoundTile({
  sound,
  selected,
  onTrigger,
  onSelect
}: {
  sound: Sound
  selected: boolean
  onTrigger: (id: string) => void
  onSelect: (id: string) => void
}): JSX.Element {
  const setContextMenu = useAppStore((state) => state.setContextMenu)
  const status = engine.getStatus(sound.id)

  return (
    <button
      type="button"
      data-tone={sound.tone}
      className={`sound-tile ${status.playing ? 'is-playing' : ''} ${selected ? 'is-selected' : ''}`}
      onClick={() => {
        onSelect(sound.id)
        onTrigger(sound.id)
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        setContextMenu({ x: event.clientX, y: event.clientY, kind: 'sound', id: sound.id })
      }}
      title={`${sound.name}${sound.hotkey ? ` · ${formatHotkey(sound.hotkey)}` : ''}`}
    >
      <div className="tile-top">
        <span className="tile-emoji">{sound.emoji}</span>
        {status.playing ? (
          <span className="equalizer" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        ) : sound.hotkey ? (
          <span className="tile-hotkey">{formatHotkey(sound.hotkey)}</span>
        ) : null}
      </div>

      <div className="tile-wave">
        <MiniWave seed={sound.id} />
      </div>

      <div className="tile-bottom">
        <span className="tile-name">{sound.name}</span>
        <span className="tile-time">{sound.duration > 0 ? formatTime(sound.duration) : '—'}</span>
      </div>

      {status.playing ? (
        <span className="tile-progress" style={{ width: `${Math.round(status.progress * 100)}%` }} />
      ) : null}
    </button>
  )
}

export function SoundGrid({
  sounds,
  selectedId,
  onTrigger,
  onSelect
}: {
  sounds: Sound[]
  selectedId: string | null
  onTrigger: (id: string) => void
  onSelect: (id: string) => void
}): JSX.Element {
  useEngineVersion()

  return (
    <div className="sound-grid">
      {sounds.map((sound) => (
        <SoundTile
          key={sound.id}
          sound={sound}
          selected={selectedId === sound.id}
          onTrigger={onTrigger}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}