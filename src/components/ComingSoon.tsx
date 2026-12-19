export default function ComingSoon({ title, note }: { title: string; note: string }) {
  return (
    <div className="page">
      <div className="page-head"><h1 className="page-title">{title}</h1></div>
      <div className="empty">
        <h2 className="empty-title">Coming soon</h2>
        <p>{note}</p>
      </div>
    </div>
  )
}
