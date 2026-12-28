import { useEffect, useState } from 'react'
import { isoDay } from '@/lib/fitness/calc'

/** Today's date, kept current on a page left open past midnight or for days in the background. */
export function useToday(): string {
  const [today, setToday] = useState(() => isoDay(new Date()))
  useEffect(() => {
    const check = () => setToday(isoDay(new Date()))
    const t = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check) }
  }, [])
  return today
}
