import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  FileAudio,
  FolderOpen,
  LayoutGrid,
  List,
  Plus,
  Search,
  Settings2
} from 'lucide-react'
import type { LayoutMode } from '@shared/types'
import { useT } from '../i18n'
import { useAppStore } from '../store'
import { Segmented } from './UI'

export function Toolbar({
  title,
  subtitle,
  layout,
  onLayout,
  search,
  onSearch,
  searchRef,
  onImport,
  onImportFolder
}: {
  title: string
  subtitle: string
  layout: LayoutMode
  onLayout: (layout: LayoutMode) => void
  search: string
  onSearch: (value: string) => void
  searchRef: React.RefObject<HTMLInputElement>
  onImport: () => void
  onImportFolder: () => void
}): JSX.Element {
  const t = useT()
  const openSettings = useAppStore((state) => state.openSettings)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (event: MouseEvent): void => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [menuOpen])

  return (
    <header className="toolbar">
      <div className="title-block">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <div className="toolbar-actions">
        <label className="search-field">
          <Search size={14.5} />
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={t('search.placeholder')}
            spellCheck={false}
          />
          {search ? (
            <button type="button" className="search-clear" onClick={() => onSearch('')} aria-label="Clear">
              ×
            </button>
          ) : (
            <kbd>{window.cue.platform === 'darwin' ? '⌘F' : 'Ctrl+F'}</kbd>
          )}
        </label>

        <Segmented
          compact
          value={layout}
          onChange={onLayout}
          options={[
            { value: 'grid', label: '', icon: <LayoutGrid size={15} /> },
            { value: 'list', label: '', icon: <List size={15} /> }
          ]}
        />

        <button
          type="button"
          className="icon-button"
          title={t('toolbar.settings')}
          onClick={openSettings}
        >
          <Settings2 size={16} />
        </button>

        <div className="import-group" ref={menuRef}>
          <button type="button" className="primary-button" onClick={onImport}>
            <Plus size={15} />
            <span>{t('toolbar.import')}</span>
          </button>
          <button
            type="button"
            className="primary-button split"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label="Import options"
          >
            <ChevronDown size={13} />
          </button>
          {menuOpen ? (
            <div className="popover">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onImport()
                }}
              >
                <FileAudio size={15} />
                <span>{t('toolbar.importFiles')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onImportFolder()
                }}
              >
                <FolderOpen size={15} />
                <span>{t('toolbar.importFolder')}</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}