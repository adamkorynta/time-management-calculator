import { useEffect, useState } from 'react'

interface Options<T> {
  /** Fallback used only when nothing is saved under `key` (e.g. data from an older storage key). */
  legacy?: T | null
  /** Validate/convert whatever was saved; defaults to merging it over the initial value. */
  normalize?: (raw: unknown) => T
}

/**
 * useState mirrored to localStorage (merged over defaults so new fields survive older saves).
 * A `seed` (e.g. from a shared link) takes priority over what was saved.
 * The third element is true while the latest save is failing, so the UI can warn that inputs won't survive a reload.
 */
export function usePersistentState<T extends object>(key: string, initial: T, seed?: T | null, options: Options<T> = {}) {
  const [value, setValue] = useState<T>(() => {
    if (seed) return seed
    try {
      const raw = localStorage.getItem(key)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        return options.normalize ? options.normalize(parsed) : { ...initial, ...(parsed as object) }
      }
    } catch {
      /* storage unavailable or corrupt — fall back to defaults */
    }
    return options.legacy ?? initial
  })

  const [saveFailed, setSaveFailed] = useState(false)
  useEffect(() => {
    let failed = false
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Quota exceeded (localStorage is shared by every project on the same github.io host) or storage blocked.
      failed = true
    }
    // Mirrors the outcome of writing to an external system (localStorage) into state.
    // oxlint-disable-next-line react/set-state-in-effect
    setSaveFailed(failed)
  }, [key, value])

  return [value, setValue, saveFailed] as const
}
