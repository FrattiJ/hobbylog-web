import { NextResponse } from 'next/server'
import { sharedReviewOf } from '@/lib/review'
import { MEAL_TAG_LABEL, readRecipe } from '@/lib/recipe'
import { badRequest, hobbyName, isPercent, libraryQuery, ok, osContext, searchParamsObject } from '@/lib/os/server'

// GET /api/os/library?since=YYYY-MM-DD, read-only, for Personal OS.
// This user's entries updated on or after `since` (default: all). The OS's
// nightly cron turns them into 99 Meta/data/hobbylog.json in the vault, and
// cooking entries also carry their recipe, which it writes to 20 Areas/Recipes.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface LibraryRow {
  id: string
  title: string
  hobby_category: string
  book_subtype: string | null
  status: string
  rating: number | null
  notes: string | null
  progress_current: number | null
  progress_total: number | null
  date_completed: string | null
  updated_at: string
  metadata: Record<string, unknown> | null
}

const COLUMNS =
  'id, title, hobby_category, book_subtype, status, rating, notes, progress_current, progress_total, date_completed, updated_at, metadata'

const PAGE = 1000

// A recipe as the OS gets it (D 7.11): read through readRecipe() so it is
// exactly what the app shows, with meal tags as their labels.
function osRecipe(metadata: Record<string, unknown> | null) {
  const r = readRecipe(metadata)
  return {
    ingredients: r.ingredients,
    steps: r.steps,
    mealTags: r.meal_tags.map((t) => MEAL_TAG_LABEL[t] ?? t),
    difficulty: r.difficulty,
    cookMinutes: r.cook_minutes,
    servings: r.servings,
  }
}

export async function GET(req: Request) {
  const ctx = osContext(req)
  if (ctx instanceof NextResponse) return ctx

  const parsed = libraryQuery.safeParse(searchParamsObject(req.url))
  if (!parsed.success) return badRequest()
  const { admin, userId } = ctx
  const since = parsed.data.since

  try {
    const rows: LibraryRow[] = []
    // Page through, since PostgREST caps a single response.
    for (let from = 0; ; from += PAGE) {
      let q = admin.from('web_entries').select(COLUMNS).eq('user_id', userId)
      if (since) q = q.gte('updated_at', `${since}T00:00:00Z`)
      const { data, error } = await q
        .order('updated_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1)
      if (error) throw error
      const page = (data ?? []) as LibraryRow[]
      rows.push(...page)
      if (page.length < PAGE) break
    }

    const entries = rows.map((e) => ({
      id: e.id,
      title: e.title,
      hobby: hobbyName(e.hobby_category, e.book_subtype),
      status: e.status,
      rating: e.rating,
      progressCurrent: e.progress_current,
      progressTotal: e.progress_total,
      percent: isPercent(e.hobby_category),
      notes: e.notes ?? '',
      // What friends read as the review: the separate review when there is one,
      // otherwise the notes of a finished entry, as before 0.13.0.
      review: sharedReviewOf(e) ?? '',
      completedAt: e.date_completed ? e.date_completed.slice(0, 10) : null,
      updatedAt: e.updated_at,
      ...(e.hobby_category === 'cooking' ? { recipe: osRecipe(e.metadata) } : {}),
    }))

    return ok({ entries })
  } catch {
    return NextResponse.json({ error: 'query_failed' }, { status: 500 })
  }
}
