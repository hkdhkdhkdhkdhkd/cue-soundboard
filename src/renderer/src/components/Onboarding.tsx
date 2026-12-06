import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Keyboard, Layers, PlayCircle, Sparkles, Upload } from 'lucide-react'
import { useAppStore } from '../store'
import { useT } from '../i18n'

const STEPS = [
  {
    icon: Upload,
    title: 'onboarding.import.title',
    desc: 'onboarding.import.desc',
    hint: 'onboarding.import.hint'
  },
  {
    icon: PlayCircle,
    title: 'onboarding.play.title',
    desc: 'onboarding.play.desc',
    hint: 'onboarding.play.hint'
  },
  {
    icon: Keyboard,
    title: 'onboarding.hotkey.title',
    desc: 'onboarding.hotkey.desc',
    hint: 'onboarding.hotkey.hint'
  },
  {
    icon: Layers,
    title: 'onboarding.sets.title',
    desc: 'onboarding.sets.desc',
    hint: 'onboarding.sets.hint'
  },
  {
    icon: Sparkles,
    title: 'onboarding.ready.title',
    desc: 'onboarding.ready.desc',
    hint: ''
  }
] as const

export function Onboarding(): JSX.Element {
  const t = useT()
  const closeOnboarding = useAppStore((state) => state.closeOnboarding)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const [index, setIndex] = useState(0)
  const step = STEPS[index]
  const Icon = step.icon
  const last = index === STEPS.length - 1

  const finish = (): void => {
    updateSettings({ onboardingDone: true })
    closeOnboarding()
  }

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') finish()
      if (event.key === 'ArrowRight' && !last) setIndex((value) => value + 1)
      if (event.key === 'ArrowLeft' && index > 0) setIndex((value) => value - 1)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  return createPortal(
    <div className="onboarding-overlay" role="dialog" aria-modal="true">
      <div className="onboarding-card">
        <button type="button" className="onboarding-skip" onClick={finish}>
          {t('onboarding.skip')}
        </button>

        <div className="onboarding-icon">
          <Icon size={26} strokeWidth={1.8} />
        </div>
        <div className="onboarding-step">
          {t('onboarding.step', { current: index + 1, total: STEPS.length })}
        </div>
        <h2>{t(step.title)}</h2>
        <p className="onboarding-desc">{t(step.desc)}</p>
        {step.hint ? <div className="onboarding-hint">{t(step.hint)}</div> : null}

        <div className="onboarding-dots">
          {STEPS.map((item, dotIndex) => (
            <button
              key={item.title}
              type="button"
              className={dotIndex === index ? 'is-active' : ''}
              aria-label={t('onboarding.step', { current: dotIndex + 1, total: STEPS.length })}
              onClick={() => setIndex(dotIndex)}
            />
          ))}
        </div>

        <div className="onboarding-actions">
          {index > 0 ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => setIndex((value) => value - 1)}
            >
              {t('onboarding.back')}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="primary-button"
            onClick={() => (last ? finish() : setIndex((value) => value + 1))}
          >
            {last ? t('onboarding.start') : t('onboarding.next')}
          </button>
        </div>

        <p className="onboarding-footnote">{t('onboarding.footnote')}</p>
      </div>
    </div>,
    document.body
  )
}