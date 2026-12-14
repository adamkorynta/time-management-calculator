/** Small ⓘ marker whose hover text explains a field. */
export default function Tip({ text }: { text: string }) {
  return (
    <span className="tip ms-1" title={text} tabIndex={0} role="img" aria-label={`Help: ${text}`}>
      ⓘ
    </span>
  )
}
