'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Library, History, BarChart2 } from 'lucide-react'

// Shelf, Timeline and Stats are three views of the same thing: what you have
// done. They share one entry in the sidebar ("History"), one title, and this
// row of tabs, so moving between them is one press.

const HISTORY_PAGES = [
  { href: '/shelf', label: 'Shelf', icon: Library },
  { href: '/timeline', label: 'Timeline', icon: History },
  { href: '/stats', label: 'Stats', icon: BarChart2 },
] as const

export default function HistoryTabs({ sub, actions }: { sub?: React.ReactNode; actions?: React.ReactNode }) {
  const pathname = (usePathname() ?? '').replace(/\/$/, '')
  return (
    <>
      <div className="page-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="page-title">History</h1>
          {sub && <p className="page-sub">{sub}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
      <nav aria-label="History views" className="tabs">
        {HISTORY_PAGES.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="tab" aria-current={pathname === href ? 'page' : undefined}>
            <Icon size={16} aria-hidden="true" /> {label}
          </Link>
        ))}
      </nav>
    </>
  )
}
