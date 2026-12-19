// Two things every overlay needs on a phone, where the on-screen keyboard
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
