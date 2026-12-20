import { useEffect, type RefObject } from 'react'

const CLOSE_AFTER_PX = 72

/**
 * Let a bottom sheet be pulled down and let go. While a finger drags it, the
 * sheet follows through the --drag custom property (the stylesheet turns that
 * into its offset); past a short pull it closes, short of that it springs back.
 * A drag only takes hold when the sheet's own content is scrolled to the top,
 * so scrolling a long sheet never closes it.
 */
export function useSwipeDown(sheet: RefObject<HTMLElement | null>, scroller: RefObject<HTMLElement | null>, active: boolean, onClose: () => void) {
  useEffect(() => {
    const el = sheet.current
    if (!active || !el) return
    let startY: number | null = null
    let pulled = 0
    const release = () => {
      el.classList.remove('dragging')
      el.style.removeProperty('--drag')
      startY = null
      pulled = 0
    }
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 1 && (scroller.current?.scrollTop ?? 0) <= 0) startY = e.touches[0].clientY
    }
    const onMove = (e: TouchEvent) => {
      if (startY === null) return
      pulled = Math.max(0, e.touches[0].clientY - startY)
      el.classList.toggle('dragging', pulled > 0)
      el.style.setProperty('--drag', `${pulled}px`)
    }
    const onEnd = () => {
      const close = pulled > CLOSE_AFTER_PX
      release()
      if (close) onClose()
    }
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: true })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', release)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', release)
      release()
    }
  }, [sheet, scroller, active, onClose])
}
