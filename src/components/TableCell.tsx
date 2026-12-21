import { useState } from 'react'

/** A typed draft is only shown while it still matches the model (so Reset or other edits can't leave stale text). */
const draftIsCurrent = (draft: string | null, value: number, scale: number) => draft !== null && Math.abs(Number(draft) / scale - value) < 1e-9

/** Derived values show 2 decimals; the column the user typed in keeps full precision. */
const round = (n: number, digits: number) => String(Math.round(n * 10 ** digits) / 10 ** digits)

interface CellProps {
  label: string
  value: number
  scale?: number
  /** True when this column is the one the user last typed into (it stays fixed when other values change). */
  source?: boolean
  invalid?: boolean
  onCommit: (v: number) => void
}

/** Editable numeric table cell: shows the derived value, keeps a text draft while the user is typing. */
export function Cell({ label, value, scale = 1, source = false, invalid = false, onCommit }: CellProps) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      step="any"
      aria-label={label}
      className={`form-control form-control-sm text-end ${invalid ? 'is-invalid' : ''} ${source ? 'cell-source' : ''}`}
      title={source ? 'You entered this column; it stays fixed when other values change.' : undefined}
      value={draftIsCurrent(draft, value, scale) ? draft! : round(value * scale, source ? 2 : 1)}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        setDraft(e.target.value)
        const n = e.target.valueAsNumber
        onCommit(Number.isFinite(n) ? Math.round((n / scale) * 1e9) / 1e9 : 0)
      }}
    />
  )
}

/** Read-only value shown in the same input shape (gray = calculated; danger = red, e.g. over-allocation). */
export function Calc({ label, value, invalid = false, danger = false }: { label: string; value: string; invalid?: boolean; danger?: boolean }) {
  return <input className={`form-control form-control-sm text-end ${invalid ? 'is-invalid' : ''} ${danger ? 'text-danger fw-semibold' : ''}`} aria-label={label} value={value} disabled readOnly />
}

/** Read-only row name in the same input shape. */
export function RowLabel({ text, hint }: { text: string; hint?: string }) {
  return <input className="form-control form-control-sm" aria-label={text} title={hint ?? text} value={text} disabled readOnly />
}
