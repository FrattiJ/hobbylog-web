'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Search, Settings, Plus, Clock, NotebookPen, Users, Sparkles, History, ListChecks } from 'lucide-react'
import type { Profile } from '@/types/database'
import { HOBBY_PATHS } from '@/lib/hobbies'
import { HOBBY_ICON_MAP } from './hobbyIcons'
import { useHobbies } from './HobbyContext'
import { useQuickActions } from './QuickActions'
import { accentVar } from './ui/accent'
import Logo from './Logo'
import Avatar from './ui/Avatar'
import { useSwipeDown } from './ui/useSwipeDown'

/** The path without a trailing slash, so /games/ and /games match. */
export function cleanPath(pathname: string): string {
  return pathname.replace(/\/$/, '') || '/'
}

export function isActive(pathname: string, href: string, also: string[] = []): boolean {
  const p = cleanPath(pathname)
  return p === href || also.includes(p) || (href !== '/dashboard' && href !== '/settings' && p.startsWith(`${href}/`))
}

function NavItem({ href, icon: Icon, label, accent, also, shortcut }: {
  href: string
  icon: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>
  label: string
  /** A hobby's colour. Everything else is marked in neutral. */
  accent?: string
  /** Other paths this item stands for, when one link covers several pages. */
  also?: string[]
  shortcut?: string
}) {
  const pathname = usePathname()
  const active = isActive(pathname, href, also)
  return (
    <Link href={href} className={`nav-item${accent ? '' : ' neutral'}`} style={accent ? accentVar(accent) : undefined}
      aria-current={active ? 'page' : undefined}>
      <Icon size={18} aria-hidden />
      <span>{label}</span>
      {shortcut && <kbd className="kbd" aria-label={`Shortcut: ${shortcut}`}>{shortcut}</kbd>}
    </Link>
  )
}

export default function Sidebar({ profile, open, onNavigate }: {
  profile: Profile | null
  /** On a phone this is a sheet that rises from the bottom bar, and this says whether it is up. */
  open: boolean
  onNavigate: () => void
}) {
  const pathname = usePathname()
  const { enabledHobbies } = useHobbies()
  const { openAdd, openLog } = useQuickActions()
  const name = profile?.username ?? 'You'
  const sheet = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useSwipeDown(sheet, scroller, open, onNavigate)

  // Opened from the Menu button, the sheet takes focus and hands it back after.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    sheet.current?.focus({ preventScroll: true })
    return () => opener?.focus({ preventScroll: true })
  }, [open])

  return (
    <aside id="app-nav" ref={sheet} tabIndex={-1} className={`sidebar${open ? ' open' : ''}`} aria-label="Main navigation"
      onClick={(e) => { if ((e.target as HTMLElement).closest('a')) onNavigate() }}>
      <span className="sheet-grip" aria-hidden="true" />
      <div ref={scroller} className="sidebar-scroll">
      <Link href="/dashboard" className="sidebar-brand" aria-label="Hobbylog home">
        <Logo />
        <span className="wordmark" translate="no">HOBBYLOG</span>
      </Link>

      <div className="sidebar-actions">
        <button type="button" className="btn btn-primary" onClick={openAdd} aria-label="Add entry">
          <Plus size={16} aria-hidden="true" /> Add
        </button>
        <button type="button" className="btn" onClick={() => openLog()} aria-label="Log session">
          <Clock size={16} aria-hidden="true" /> Log
        </button>
      </div>

      <nav className="nav">
        <div className="nav-group nav-primary">
          <NavItem href="/dashboard" icon={Home} label="Home" />
          <NavItem href="/search" icon={Search} label="Search" shortcut="/" />
          <NavItem href="/suggestions" icon={Sparkles} label="What Next" />
        </div>

        <div className="nav-group nav-hobbies" role="group" aria-labelledby="nav-hobbies">
          <p id="nav-hobbies" className="nav-label">Hobbies</p>
          {enabledHobbies.map((hobby) => {
            const Icon = HOBBY_ICON_MAP[hobby.icon]
            return Icon ? <NavItem key={hobby.id} href={HOBBY_PATHS[hobby.id]} icon={Icon} label={hobby.pluralLabel} accent={hobby.accent} /> : null
          })}
        </div>

        <div className="nav-group nav-places divided">
          {/* Shelf, Timeline and Stats are one destination with three tabs. */}
          <NavItem href="/shelf" icon={History} label="History" also={['/timeline', '/stats']} />
          <NavItem href="/lists" icon={ListChecks} label="Lists" />
          <NavItem href="/notes" icon={NotebookPen} label="Notes" />
          <NavItem href="/friends" icon={Users} label="Friends" />
        </div>
      </nav>

      <div className="sidebar-foot">
        <div className="profile-row">
          <Link href="/profile" className="profile-link" aria-current={cleanPath(pathname) === '/profile' ? 'page' : undefined}>
            <Avatar url={profile?.avatar_url} name={name} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: 'var(--text-hi)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
              <span style={{ display: 'block', fontSize: 13, color: 'var(--text-dim)' }}>Profile</span>
            </span>
          </Link>
          <Link href="/settings" className="btn btn-ghost btn-icon" aria-label="Settings" aria-current={cleanPath(pathname) === '/settings' ? 'page' : undefined}>
            <Settings size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
      </div>
    </aside>
  )
}
