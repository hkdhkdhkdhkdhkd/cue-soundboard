import { Square, Volume2 } from 'lucide-react'
import { engine, useEngineVersion } from '../audio'
import { useT } from '../i18n'
import { useAppStore } from '../store'

export function Footer(): JSX.Element {
  useEngineVersion()
  const t = useT()
  const masterVolume = useAppStore((state) => state.settings.masterVolume)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const activeCount = engine.getActiveCount()

  return (
    <footer className="footer">
      <div className="footer-left">
        <button
          type="button"
          className="stop-all-button"
          onClick={() => engine.stopAll()}
          disabled={activeCount === 0}
        >
          <Square size={11} fill="currentColor" />
          <span>{t('footer.stopAll')}</span>
          <kbd>Space</kbd>
        </button>
        <span className={`footer-status ${activeCount > 0 ? 'is-active' : ''}`}>
          {activeCount > 0 ? <span className="live-dot" /> : null}
          {activeCount > 0 ? t('footer.active', { n: activeCount }) : t('footer.idle')}
        </span>
      </div>

      <div className="footer-right">
        <Volume2 size={14.5} />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={masterVolume}
          onChange={(event) => updateSettings({ masterVolume: Number(event.target.value) })}
          title={t('footer.masterVolume')}
        />
        <span className="master-value">{Math.round(masterVolume * 100)}%</span>
      </div>
    </footer>
  )
}