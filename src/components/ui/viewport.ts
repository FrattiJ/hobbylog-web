// Three things every overlay needs on a phone, where the on-screen keyboard
// covers the bottom of the page without resizing it and iOS ignores
// overflow: hidden on the page behind.

let locks = 0
let savedY = 0

/** Pin the page behind an overlay so it cannot scroll. Returns the release. */
export function lockScroll(): () => void {
  if (locks++ === 0) {
    savedY = window.scrollY
    Object.assign(document.body.style, { position: 'fixed', top: `-${savedY}px`, left: '0', right: '0', width: '100%' })
  }
  let released = false
  return () => {
    if (released) return
    released = true
    if (--locks > 0) return
    Object.assign(document.body.style, { position: '', top: '', left: '', right: '', width: '' })
    window.scrollTo(0, savedY)
  }
}

/** Keep an overlay inside the part of the screen the keyboard leaves visible. */
export function fitVisibleViewport(el: HTMLElement): () => void {
  const vv = window.visualViewport
  if (!vv) return () => {}
  const fit = () => {
    el.style.top = `${vv.offsetTop}px`
    el.style.height = `${vv.height}px`
    el.style.bottom = 'auto'
    el.style.setProperty('--vvh', `${vv.height}px`)
  }
  fit()
  vv.addEventListener('resize', fit)
  vv.addEventListener('scroll', fit)
  return () => {
    vv.removeEventListener('resize', fit)
    vv.removeEventListener('scroll', fit)
  }
}

/** Whether anything between `target` and `root` can still scroll the way a drag is going. */
function canScroll(target: EventTarget | null, root: HTMLElement, down: boolean): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== root; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue
    if (down ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true
  }
  return false
}

/**
 * Stop a drag on an overlay from moving the screen. With the keyboard open iOS
 * lets a finger pan the whole visible screen even over a pinned page, so a drag
 * only goes through where the overlay itself has something left to scroll.
 */
export function containTouch(overlay: HTMLElement): () => void {
  let startX = 0, startY = 0
  const onStart = (e: TouchEvent) => { startX = e.touches[0].clientX; startY = e.touches[0].clientY }
  const onMove = (e: TouchEvent) => {
    if (e.touches.length > 1) return
    const dx = e.touches[0].clientX - startX, dy = e.touches[0].clientY - startY
    if (Math.abs(dx) > Math.abs(dy)) return
    // A finger moving up scrolls the content down.
    if (!canScroll(e.target, overlay, dy < 0) && e.cancelable) e.preventDefault()
  }
  overlay.addEventListener('touchstart', onStart, { passive: true })
  overlay.addEventListener('touchmove', onMove, { passive: false })
  return () => {
    overlay.removeEventListener('touchstart', onStart)
    overlay.removeEventListener('touchmove', onMove)
  }
}
