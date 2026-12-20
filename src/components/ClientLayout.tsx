'use client'

import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { Home, Sparkles, Plus, Clock, Menu, Search, X } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { supabase, arrivedViaRecoveryLink } from '@/lib/supabaseClient'
import Sidebar, { isActive } from './Sidebar'
import Landing from './Landing'
import ResetPasswordScreen from './ResetPasswordScreen'
import OnboardingSelector from './OnboardingSelector'
import WhatsNew from './WhatsNew'
import QuickAddPanel from './QuickAddPanel'
import QuickLogModal from './QuickLogModal'
import { lockScroll } from './ui/viewport'
import { useToast } from './Toast'
import Logo from './Logo'
import { HobbyContext } from './HobbyContext'
import { QuickActionsContext } from './QuickActions'
import { hasUnseenChangelog, markChangelogSeen } from '@/lib/changelog'
import { HOBBIES } from '@/lib/hobbies'
import { setReadingPace } from '@/lib/hours'
import { getProfile, setEnabledHobbies, completeOnboarding, acceptInvite, PROFILE_CHANGED_EVENT, type WebProfile } from '@/lib/db'
import { getTheme, applyTheme, getDisplaySize, applyDisplaySize } from '@/lib/theme'
import type { HobbyCategory } from '@/types/database'

/** True when a key press is going into a field rather than to the page. */
function typingInto(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

const INVITE_KEY = 'hobbylog:invite'

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const toast = useToast()
  const toastRef = useRef(toast)
  useEffect(() => { toastRef.current = toast }, [toast])
  const router = useRouter()
  const pathname = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  // Set while a password-reset link's session is waiting on a new password.
  // Seeded from the URL the page opened with, because the client's own
  // PASSWORD_RECOVERY event can fire before the subscription below exists.
  const [recovering, setRecovering] = useState(arrivedViaRecoveryLink)
  const [profile, setProfile] = useState<WebProfile | null>(null)
  const [profileReady, setProfileReady] = useState(false)
  const [enabledIds, setEnabledIds] = useState<HobbyCategory[]>(HOBBIES.map((h) => h.id))
  const [showWhatsNew, setShowWhatsNew] = useState(false)
  const [adding, setAdding] = useState(false)
  // null: closed. '': open on the search for an entry. An id: open on that entry.
  const [logFor, setLogFor] = useState<string | null>(null)

  useEffect(() => {
    // An invite link (/friends?invite=CODE) is kept until someone is signed in,
    // so it survives signing up first.
    const invite = new URLSearchParams(window.location.search).get('invite')
    if (invite) localStorage.setItem(INVITE_KEY, invite)
    applyTheme(getTheme())
    applyDisplaySize(getDisplaySize())
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      // Backing out of the reset must not leave the next sign-in stuck on it.
      if (event === 'SIGNED_OUT') setRecovering(false)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadProfile = useCallback(() => {
    getProfile().then((p) => {
      // Before children render, so every hours figure uses the reader's pace.
      setReadingPace(p.reading_sec_per_page)
      setProfile(p)
      if (p.enabled_hobbies) setEnabledIds(p.enabled_hobbies)
      setProfileReady(true)
      if (p.onboarded && hasUnseenChangelog()) setShowWhatsNew(true)
    }).catch(() => { setProfileReady(true) })
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); setProfileReady(false); return }
    loadProfile()
    const invite = localStorage.getItem(INVITE_KEY)
    if (invite) {
      localStorage.removeItem(INVITE_KEY)
      acceptInvite(invite)
        .then((name) => {
          if (!name) return
          toastRef.current.success(`You and ${name} are now friends`)
          router.push('/friends')
          window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT))
        })
        .catch(() => toastRef.current.error('That invite link did not work. Ask for a new one.'))
    }
    window.addEventListener(PROFILE_CHANGED_EVENT, loadProfile)
    return () => window.removeEventListener(PROFILE_CHANGED_EVENT, loadProfile)
  }, [session, loadProfile, router])

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])
  useEffect(() => { setDrawerOpen(false) }, [pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const unlock = lockScroll()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); unlock() }
  }, [drawerOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || typingInto(e.target)) return
      if (document.querySelector('[aria-modal="true"]')) return
      e.preventDefault()
      router.push('/search')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router])

  const handleSetEnabledIds = useCallback(async (ids: HobbyCategory[]) => {
    await setEnabledHobbies(ids)
    setEnabledIds(ids)
  }, [])

  const handleOnboardingComplete = useCallback(async (ids: HobbyCategory[], goToImport: boolean) => {
    await completeOnboarding(ids)
    markChangelogSeen() // brand-new users skip the popup for the version they joined on
    setEnabledIds(ids)
    loadProfile()
    if (goToImport) router.push('/import')
  }, [loadProfile, router])

  const quickActions = useMemo(() => ({
    openAdd: () => { setDrawerOpen(false); setAdding(true) },
    openLog: (entryId?: string) => { setDrawerOpen(false); setLogFor(entryId ?? '') },
  }), [])

  const enabledHobbies = HOBBIES.filter((h) => enabledIds.includes(h.id))
  const pageHobby = enabledHobbies.find((h) => !h.customSection && pathname === `/${h.id}`)?.id

  const loading = (
    <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-busy="true">
      <span className="muted" style={{ fontSize: 14 }}>Loading…</span>
    </div>
  )

  if (!ready) return loading
  if (!session) return <Landing />
  if (recovering) return <ResetPasswordScreen onDone={() => setRecovering(false)} />
  if (!profileReady) return loading
  if (profile && !profile.onboarded) return <OnboardingSelector onComplete={handleOnboardingComplete} />

  const here = (href: string) => (isActive(pathname, href) ? 'page' as const : undefined)

  return (
    <HobbyContext.Provider value={{ enabledIds, enabledHobbies, setEnabledIds: handleSetEnabledIds }}>
      <QuickActionsContext.Provider value={quickActions}>
        <div className="app">
          <a href="#main" className="skip-link">Skip to content</a>

          {/* Phone: the brand and Search along the top, the main places along
              the bottom where a thumb reaches them. */}
          <header className="topbar">
            <Link href="/dashboard" className="sidebar-brand" style={{ padding: 0 }} aria-label="Hobbylog home">
              <Logo size={26} />
              <span className="wordmark" translate="no">HOBBYLOG</span>
            </Link>
            <Link href="/search" className="btn btn-ghost btn-icon" aria-label="Search your hobbies" aria-current={here('/search')}>
              <Search size={20} aria-hidden="true" />
            </Link>
          </header>

          {drawerOpen && <div className="scrim" onClick={closeDrawer} aria-hidden="true" />}
          <Sidebar profile={profile} open={drawerOpen} onNavigate={closeDrawer} />

          <main id="main" className="main">
            {children}
          </main>

          <nav className="bottombar" aria-label="Quick navigation">
            <Link href="/dashboard" className="bb-item" aria-current={here('/dashboard')} onClick={closeDrawer}>
              <Home size={22} aria-hidden="true" /> Home
            </Link>
            <Link href="/suggestions" className="bb-item" aria-current={here('/suggestions')} onClick={closeDrawer}>
              <Sparkles size={22} aria-hidden="true" /> What Next
            </Link>
            <button type="button" className="bb-item" onClick={quickActions.openAdd} aria-label="Add entry">
              <span className="bb-add" aria-hidden="true"><Plus size={20} /></span> Add
            </button>
            <button type="button" className="bb-item" onClick={() => quickActions.openLog()} aria-label="Log session">
              <Clock size={22} aria-hidden="true" /> Log
            </button>
            <button type="button" className="bb-item" onClick={() => setDrawerOpen((v) => !v)} aria-expanded={drawerOpen} aria-controls="app-nav">
              {drawerOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />} {drawerOpen ? 'Close' : 'Menu'}
            </button>
          </nav>

          {adding && <QuickAddPanel initial={pageHobby} onClose={() => setAdding(false)} />}
          {logFor !== null && <QuickLogModal entryId={logFor || undefined} onClose={() => setLogFor(null)} />}
          {showWhatsNew && <WhatsNew onClose={() => setShowWhatsNew(false)} />}
        </div>
      </QuickActionsContext.Provider>
    </HobbyContext.Provider>
  )
}
