import { useEffect } from 'react'
import {
  FolderOpen,
  Pencil,
  Play,
  Square,
  Trash2,
  Waves,
  XCircle
} from 'lucide-react'
import { engine } from '../audio'
import { useT } from '../i18n'
import { useAppStore } from '../store'

export function ContextMenu({
  onTrigger,
  onStop,
  onEdit,
  onReveal,
  onDeleteSound,
  onRenameSet,
  onDeleteSet
}: {
  onTrigger: (id: string) => void
  onStop: (id: string) => void
  onEdit: (id: string) => void
  onReveal: (id: string) => void
  onDeleteSound: (id: string) => void
  onRenameSet: (id: string) => void
  onDeleteSet: (id: string) => void
}): JSX.Element | null {
  const t = useT()
  const menu = useAppStore((state) => state.contextMenu)
  const setContextMenu = useAppStore((state) => state.setContextMenu)
  const sounds = useAppStore((state) => state.sounds)
  const sets = useAppStore((state) => state.sets)
  const activeSetId = useAppStore((state) => state.activeSetId)
  const removeSoundFromSet = useAppStore((state) => state.removeSoundFromSet)

  useEffect(() => {
    if (!menu) return
    const close = (): void => setContextMenu(null)
    const key = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setContextMenu(null)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', key)
    window.addEventListener('blur', close)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', close)
    }
  }, [menu, setContextMenu])

  if (!menu) return null

  const left = Math.min(menu.x, window.innerWidth - 230)
  const top = Math.min(menu.y, window.innerHeight - 250)

  if (menu.kind === 'set') {
    const set = sets.find((item) => item.id === menu.id)
    if (!set) return null
    return (
      <div
        className="context-menu"
        style={{ left, top }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            setContextMenu(null)
            onRenameSet(set.id)
          }}
        >
          <Pencil size={14} />
          <span>{t('common.rename')}</span>
        </button>
        <div className="context-separator" />
        <button
          type="button"
          className="is-danger"
          onClick={() => {
            setContextMenu(null)
            onDeleteSet(set.id)
          }}
        >
          <Trash2 size={14} />
          <span>{t('common.delete')}</span>
        </button>
      </div>
    )
  }

  const sound = sounds.find((item) => item.id === menu.id)
  if (!sound) return null
  const activeSet = sets.find((item) => item.id === activeSetId)
  const inActiveSet = activeSet?.soundIds.includes(sound.id) ?? false
  const playing = engine.getStatus(sound.id).playing

  return (
    <div
      className="context-menu"
      style={{ left, top }}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => {
          setContextMenu(null)
          if (playing) onStop(sound.id)
          else onTrigger(sound.id)
        }}
      >
        {playing ? <Square size={14} /> : <Play size={14} />}
        <span>{playing ? t('context.stop') : t('context.play')}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          setContextMenu(null)
          onEdit(sound.id)
        }}
      >
        <Waves size={14} />
        <span>{t('context.edit')}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          setContextMenu(null)
          onReveal(sound.id)
        }}
      >
        <FolderOpen size={14} />
        <span>{t('context.reveal')}</span>
      </button>
      {activeSet && inActiveSet ? (
        <button
          type="button"
          onClick={() => {
            setContextMenu(null)
            removeSoundFromSet(activeSet.id, sound.id)
          }}
        >
          <XCircle size={14} />
          <span>{t('context.removeFromSet')}</span>
        </button>
      ) : null}
      <div className="context-separator" />
      <button
        type="button"
        className="is-danger"
        onClick={() => {
          setContextMenu(null)
          onDeleteSound(sound.id)
        }}
      >
        <Trash2 size={14} />
        <span>{t('context.delete')}</span>
      </button>
    </div>
  )
}