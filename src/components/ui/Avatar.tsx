/** A person's photo, or the first letter of their name when there is none. */
export default function Avatar({ url, name, size = 36 }: { url: string | null | undefined; name: string; size?: number }) {
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt="" loading="lazy" decoding="async" />
        : (name || '?')[0].toUpperCase()}
    </span>
  )
}
