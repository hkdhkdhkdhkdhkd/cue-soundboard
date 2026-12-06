import { useEffect, useRef, useState } from 'react'
import { Play, RotateCcw, Square } from 'lucide-react'
import type { Sound } from '@shared/types'
import { engine, useEngineVersion } from '../audio'
import { useT } from '../i18n'
import { useAppStore } from '../store'
import { clamp, formatTime, loadDuration } from '../utils'
import { getPeaks } from '../waveform'
import { Modal } from './UI'

export function TrimEditor({ sound, onClose }: { sound: Sound; onClose: () => void }): JSX.Element {
  const t = useT()
  const updateSound = useAppStore((state) => state.updateSound)
  useEngineVersion()

  const duration = sound.duration > 0 ? sound.duration : 1
  const ready = sound.duration > 0
  const [peaks, setPeaks] = useState<number[] | null>(null)
  const [error, setError] = useState(false)
  const [trimStart, setTrimStart] = useState(sound.trimStart)
  const [trimEnd, setTrimEnd] = useState(sound.trimEnd > 0 ? sound.trimEnd : sound.duration)
  const [dragging, setDragging] = useState<'start' | 'end' | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const status = engine.getStatus(sound.id)
  const previewing = status.playing

  useEffect(() => {
    if (sound.duration > 0) return
    let cancelled = false
    void loadDuration(sound.path).then((value) => {
      if (cancelled || value <= 0) return
      updateSound(sound.id, { duration: value })
    })
    return () => {
      cancelled = true
    }
  }, [sound.duration, sound.id, sound.path, updateSound])

  useEffect(() => {
    if (sound.duration <= 0) return
    setTrimEnd((end) => (end > 0 ? Math.min(end, sound.duration) : sound.duration))
    setTrimStart((start) => clamp(start, 0, sound.duration - 0.1))
  }, [sound.duration])

  useEffect(() => {
    let cancelled = false
    setPeaks(null)
    setError(false)
    getPeaks(sound.path)
      .then((result) => {
        if (!cancelled) setPeaks(result)
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [sound.path])

  useEffect(() => {
    return () => {
      engine.stop(sound.id, true)
    }
  }, [sound.id])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !peaks) return

    const draw = (): void => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, rect.width, rect.height)

      const styles = getComputedStyle(canvas)
      const accent = styles.getPropertyValue('--accent').trim() || '#0071e3'
      const muted = styles.getPropertyValue('--wave-muted').trim() || 'rgba(120,120,128,0.35)'
      const width = rect.width
      const height = rect.height
      const mid = height / 2
      const startX = (trimStart / duration) * width
      const endX = (trimEnd / duration) * width

      ctx.fillStyle = `${accent}1a`
      ctx.fillRect(startX, 0, Math.max(0, endX - startX), height)

      const slot = width / peaks.length
      const barWidth = Math.max(1, slot * 0.62)
      peaks.forEach((peak, index) => {
        const x = index * slot
        const barHeight = Math.max(1.5, peak * height * 0.42)
        ctx.fillStyle = x >= startX && x <= endX ? accent : muted
        ctx.fillRect(x, mid - barHeight, barWidth, barHeight * 2)
      })

      ctx.fillStyle = accent
      for (const x of [startX, endX]) {
        ctx.fillRect(Math.max(0, Math.min(width - 2, x - 1)), 0, 2, height)
        ctx.beginPath()
        ctx.arc(Math.max(4, Math.min(width - 4, x)), mid, 5, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [peaks, trimStart, trimEnd, duration])

  const ratioAt = (clientX: number): number => {
    const canvas = canvasRef.current
    if (!canvas) return 0
    const rect = canvas.getBoundingClientRect()
    return clamp((clientX - rect.left) / rect.width, 0, 1)
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>): void => {
    if (!peaks) return
    const ratio = ratioAt(event.clientX)
    const target = Math.abs(ratio * duration - trimStart) <= Math.abs(ratio * duration - trimEnd) ? 'start' : 'end'
    setDragging(target)
    if (target === 'start') setTrimStart(clamp(ratio * duration, 0, trimEnd - 0.1))
    else setTrimEnd(clamp(ratio * duration, trimStart + 0.1, duration))
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>): void => {
    if (!dragging) return
    const time = ratioAt(event.clientX) * duration
    if (dragging === 'start') setTrimStart(clamp(time, 0, trimEnd - 0.1))
    else setTrimEnd(clamp(time, trimStart + 0.1, duration))
  }

  const stopPreview = (): void => {
    engine.stop(sound.id, true)
  }

  const togglePreview = (): void => {
    if (previewing) {
      stopPreview()
      return
    }
    engine.stop(sound.id, true)
    void engine.play(sound, { trimStart, trimEnd })
  }

  const save = (): void => {
    stopPreview()
    updateSound(sound.id, {
      trimStart,
      trimEnd: trimEnd >= duration - 0.005 ? 0 : trimEnd
    })
    onClose()
  }

  const reset = (): void => {
    setTrimStart(0)
    setTrimEnd(duration)
  }

  return (
    <Modal onClose={onClose} className="trim-modal" width={780}>
      <div className="trim-header">
        <div>
          <h2>{t('trim.title')}</h2>
          <p>{sound.name}</p>
        </div>
        <span className="trim-duration mono">{ready ? formatTime(duration, true) : '—'}</span>
      </div>

      <div className="trim-canvas-wrap">
        {error ? (
          <div className="trim-placeholder is-error">{t('trim.loadError')}</div>
        ) : !peaks ? (
          <div className="trim-placeholder">
            <span className="spinner" />
            {t('trim.loading')}
          </div>
        ) : null}
        <canvas
          ref={canvasRef}
          className={`trim-canvas ${peaks ? 'is-ready' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDragging(null)}
          onPointerCancel={() => setDragging(null)}
        />
      </div>

      <div className="trim-meta">
        <div className="trim-time">
          <span>{t('trim.start')}</span>
          <strong className="mono">{formatTime(trimStart, true)}</strong>
        </div>
        <div className="trim-time">
          <span>{t('trim.selection')}</span>
          <strong className="mono">{formatTime(Math.max(0, trimEnd - trimStart), true)}</strong>
        </div>
        <div className="trim-time align-right">
          <span>{t('trim.end')}</span>
          <strong className="mono">{formatTime(trimEnd, true)}</strong>
        </div>
      </div>

      <p className="trim-hint">{t('trim.hint')}</p>

      <div className="trim-footer">
        <button type="button" className="ghost-button" onClick={reset}>
          <RotateCcw size={14} />
          <span>{t('trim.reset')}</span>
        </button>
        <div className="trim-footer-right">
          <button type="button" className="secondary-button" onClick={togglePreview} disabled={!peaks || !ready}>
            {previewing ? <Square size={12} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
            <span>{previewing ? t('trim.stop') : t('trim.preview')}</span>
          </button>
          <button type="button" className="ghost-button" onClick={onClose}>
            {t('trim.cancel')}
          </button>
          <button type="button" className="primary-button" onClick={save} disabled={!peaks || !ready}>
            {t('trim.save')}
          </button>
        </div>
      </div>
    </Modal>
  )
}