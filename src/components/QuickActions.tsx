'use client'

import { createContext, useContext } from 'react'

// The two things you can do from anywhere: add an entry and log a session.
// The shell owns the dialogs; anything inside it can open them.
export interface QuickActions {
  openAdd: () => void
  /** Log a session, straight onto one entry when its id is given. */
  openLog: (entryId?: string) => void
}

export const QuickActionsContext = createContext<QuickActions>({ openAdd: () => {}, openLog: () => {} })

export function useQuickActions(): QuickActions {
  return useContext(QuickActionsContext)
}
