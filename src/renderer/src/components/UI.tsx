import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, Check, X } from 'lucide-react'
import { useT } from '../i18n'
import { useAppStore } from '../store'
import {
  acceleratorFromEvent,
  formatHotkey,
  isGlobalAccelerator
} from '../utils'

export function Modal({
  children,
  onClose,
  className = '',
  width
}: {
  children: React.ReactNode
  onClose: () => void
  className?: string
  width?: number
}): JSX.Element {
  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className={`modal ${className}`} style={width ? { width } : undefined} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>,
    document.body
  )
}

export function Switch({
  checked,
  onChange,
  label
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label?: string
}): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-knob" />
    </button>
  )
}

export function Toasts(): JSX.Element {
  const toasts = useAppStore((state) => state.toasts)
  const dismiss = useAppStore((state) => state.dismissToast)

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          className={`toast ${toast.tone === 'error' ? 'is-error' : ''}`}
          onClick={() => dismiss(toast.id)}
        >
          {toast.tone === 'error' ? <AlertCircle size={15} /> : <Check size={15} />}
          <span>{toast.message}</span>
        </button>
      ))}
    </div>
  )
}

export function ShortcutRecorder({
  value,
  onChange
}: {
  value: string | null
  onChange: (value: string | null) => void
}): JSX.Element {
  const t = useT()
  const [recording, setRecording] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!recording) return
    const handler = (event: KeyboardEvent): void => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setRecording(false)
        return
      }
      if (event.key === 'Backspace' || event.key === 'Delete') {
        onChange(null)
        setRecording(false)
        return
      }
      const accelerator = acceleratorFromEvent(event)
      if (accelerator) {
        onChange(accelerator)
        setRecording(false)
      }
    }
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [recording, onChange])

  return (
    <div className="shortcut-row">
      <button
        ref={buttonRef}
        type="button"
        className={`shortcut-button ${recording ? 'is-recording' : ''} ${!value ? 'is-empty' : ''}`}
        onClick={() => setRecording(true)}
      >
        {recording ? (
          <span className="recording-label">{t('shortcut.recording')}</span>
        ) : value ? (
          <span>{formatHotkey(value)}</span>
        ) : (
          <span>{t('shortcut.add')}</span>
        )}
      </button>
      {value ? (
        <>
          {!isGlobalAccelerator(value) ? <span className="badge">{t('shortcut.local')}</span> : null}
          <button
            type="button"
            className="icon-button tiny"
            title={t('shortcut.clear')}
            onClick={() => {
              onChange(null)
              setRecording(false)
            }}
          >
            <X size={13} />
          </button>
        </>
      ) : null}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  compact = false
}: {
  value: T
  options: { value: T; label: string; icon?: React.ReactNode }[]
  onChange: (value: T) => void
  compact?: boolean
}): JSX.Element {
  return (
    <div className={`segmented ${compact ? 'is-compact' : ''}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'is-active' : ''}
          onClick={() => onChange(option.value)}
          title={option.label}
        >
          {option.icon}
          {option.label ? <span>{option.label}</span> : null}
        </button>
      ))}
    </div>
  )
}