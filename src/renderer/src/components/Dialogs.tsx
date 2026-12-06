import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { Modal } from './UI'

export function NameDialog({
  title,
  initialValue,
  confirmLabel,
  onCancel,
  onSubmit
}: {
  title: string
  initialValue: string
  confirmLabel: string
  onCancel: () => void
  onSubmit: (value: string) => void
}): JSX.Element {
  const t = useT()
  const [value, setValue] = useState(initialValue)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  return (
    <Modal onClose={onCancel} className="dialog" width={380}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const trimmed = value.trim()
          if (trimmed) onSubmit(trimmed)
        }}
      >
        <h3>{title}</h3>
        <input
          ref={inputRef}
          type="text"
          value={value}
          placeholder={t('setDialog.placeholder')}
          onChange={(event) => setValue(event.target.value)}
          spellCheck={false}
        />
        <div className="dialog-actions">
          <button type="button" className="ghost-button" onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="primary-button" disabled={!value.trim()}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onCancel,
  onConfirm
}: {
  title: string
  message: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}): JSX.Element {
  const t = useT()
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    confirmRef.current?.focus()
  }, [])

  return (
    <Modal onClose={onCancel} className="dialog" width={400}>
      <h3>{title}</h3>
      <p className="dialog-message">{message}</p>
      <div className="dialog-actions">
        <button type="button" className="ghost-button" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button ref={confirmRef} type="button" className="danger-solid-button" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}