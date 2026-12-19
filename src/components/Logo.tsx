// The Hobbylog mark: an H drawn in blocks inside the chamfered frame.
export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 400 400" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="400" height="400" fill="#06070d" />
      <polygon points="52,0 400,0 400,348 348,400 0,400 0,52" fill="#0d1117" />
      <polygon points="0,0 52,0 0,52" fill="#a577f2" />
      <polygon points="52,0 400,0 400,348 348,400 0,400 0,52" fill="none" stroke="#a577f2" strokeWidth="8" />
      <rect x="54" y="72" width="80" height="272" fill="#e2e8f0" />
      <rect x="54" y="200" width="218" height="38" fill="#e2e8f0" />
      <rect x="148" y="302" width="62" height="42" fill="#a577f2" />
      <rect x="220" y="200" width="62" height="144" fill="#a577f2" />
      <rect x="292" y="72" width="68" height="272" fill="#a577f2" />
    </svg>
  )
}
