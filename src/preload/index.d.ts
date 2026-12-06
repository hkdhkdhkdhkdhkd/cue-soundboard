import type { CueApi } from '../shared/types'

declare global {
  interface Window {
    cue: CueApi
  }
}

export {}