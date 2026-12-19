'use client'

import TimeWindowsPanel from '@/components/TimeWindowsPanel'
import ReadingPacePanel from '@/components/ReadingPacePanel'

export default function ReadingTimeSection() {
  return (
    <div className="settings">
      <TimeWindowsPanel />
      <ReadingPacePanel />
    </div>
  )
}
