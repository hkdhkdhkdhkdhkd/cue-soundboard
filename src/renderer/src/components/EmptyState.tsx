import { FolderOpen, SearchX, UploadCloud } from 'lucide-react'
import { useT } from '../i18n'

export function EmptyState({
  hasQuery,
  onImport,
  onImportFolder
}: {
  hasQuery: boolean
  onImport: () => void
  onImportFolder: () => void
}): JSX.Element {
  const t = useT()

  if (hasQuery) {
    return (
      <div className="empty-state compact">
        <div className="empty-icon muted">
          <SearchX size={26} />
        </div>
        <h2>{t('empty.noResults')}</h2>
        <p>{t('empty.noResultsDesc')}</p>
      </div>
    )
  }

  return (
    <div className="empty-state">
      <div className="empty-icon">
        <UploadCloud size={30} />
      </div>
      <h2>{t('empty.title')}</h2>
      <p>{t('empty.desc')}</p>
      <div className="empty-actions">
        <button type="button" className="primary-button large" onClick={onImport}>
          <UploadCloud size={16} />
          <span>{t('empty.import')}</span>
        </button>
        <button type="button" className="secondary-button large" onClick={onImportFolder}>
          <FolderOpen size={16} />
          <span>{t('empty.folder')}</span>
        </button>
      </div>
    </div>
  )
}