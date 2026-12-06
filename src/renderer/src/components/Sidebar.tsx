import { Inbox, Play, Plus, Settings2, Sparkles } from 'lucide-react'
import { useT } from '../i18n'
import { useAppStore } from '../store'
import { isMacPlatform } from '../utils'

export function Sidebar({
  onNewSet,
  onRenameSet
}: {
  onNewSet: () => void
  onRenameSet: (setId: string) => void
}): JSX.Element {
  const t = useT()
  const sets = useAppStore((state) => state.sets)
  const sounds = useAppStore((state) => state.sounds)
  const activeSetId = useAppStore((state) => state.activeSetId)
  const setActiveSet = useAppStore((state) => state.setActiveSet)
  const openSettings = useAppStore((state) => state.openSettings)
  const setContextMenu = useAppStore((state) => state.setContextMenu)

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <Play size={17} fill="currentColor" />
        </div>
        <div className="brand-text">
          <div className="brand-name">Cue</div>
          <div className="brand-tagline">{t('app.tagline')}</div>
        </div>
      </div>

      <div className="nav-section">
        <div className="nav-label">{t('nav.library')}</div>
        <button
          type="button"
          className={`nav-item ${activeSetId === 'all' ? 'is-active' : ''}`}
          onClick={() => setActiveSet('all')}
        >
          <Inbox size={15.5} />
          <span className="nav-item-label">{t('nav.all')}</span>
          <span className="nav-count">{sounds.length}</span>
        </button>
      </div>

      <div className="nav-section nav-section-sets">
        <div className="nav-label-row">
          <span className="nav-label">{t('nav.sets')}</span>
          <button type="button" className="nav-add" title={t('nav.newSet')} onClick={onNewSet}>
            <Plus size={14} />
          </button>
        </div>
        <div className="nav-list">
          {sets.length === 0 ? (
            <div className="nav-empty">
              <Sparkles size={14} />
              <span>{t('nav.noSets')}</span>
            </div>
          ) : (
            sets.map((set) => (
              <button
                key={set.id}
                type="button"
                className={`nav-item ${activeSetId === set.id ? 'is-active' : ''}`}
                onClick={() => setActiveSet(set.id)}
                onDoubleClick={() => onRenameSet(set.id)}
                onContextMenu={(event) => {
                  event.preventDefault()
                  setContextMenu({ x: event.clientX, y: event.clientY, kind: 'set', id: set.id })
                }}
                title={t('nav.setHint')}
              >
                <span className="set-dot" />
                <span className="nav-item-label">{set.name}</span>
                <span className="nav-count">{set.soundIds.length}</span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="sidebar-footer">
        <button type="button" className="nav-item" onClick={openSettings}>
          <Settings2 size={15.5} />
          <span className="nav-item-label">{t('nav.settings')}</span>
          <kbd>{isMacPlatform() ? '⌘,' : 'Ctrl+,'}</kbd>
        </button>
      </div>
    </aside>
  )
}