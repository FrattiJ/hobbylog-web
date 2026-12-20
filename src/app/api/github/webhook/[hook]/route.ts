import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { SUPABASE_URL } from '@/lib/supabaseConfig'
import { countable } from '@/lib/github/commits'

// POST /api/github/webhook/<hook_id>: a GitHub repository's push webhook.
// The address names whose hook it is and the signature proves it: only someone
// holding that person's secret can make a delivery count. The commits worth
// counting go to web_github_log_push (migration 0023), which stores them and
// rebuilds the sessions in one transaction.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const person = z.object({ name: z.string().optional(), username: z.string().optional() }).optional()
const push = z.object({
  ref: z.string(),
  deleted: z.boolean().optional(),
  repository: z.object({ full_name: z.string() }),
  commits: z.array(z.object({
    id: z.string().min(1),
    message: z.string(),
    timestamp: z.string().datetime({ offset: true }),
    author: person,
    committer: person,
  })).default([]),
})

const reply = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

function signed(body: string, secret: string, header: string | null): boolean {
  if (!header) return false
  const want = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`)
  const given = Buffer.from(header)
  return given.length === want.length && timingSafeEqual(given, want)
}

// GitHub sends JSON, or the same JSON in a form field when the hook was left on
// its default content type. The signature covers the raw body either way.
function payloadOf(raw: string, contentType: string | null): unknown {
  const json = contentType?.includes('x-www-form-urlencoded') ? new URLSearchParams(raw).get('payload') ?? '' : raw
  try { return JSON.parse(json) } catch { return null }
}

export async function POST(req: Request, { params }: { params: Promise<{ hook: string }> }) {
  const { hook } = await params
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!service || !z.string().uuid().safeParse(hook).success) return reply({ error: 'not_found' }, 404)
  const admin = createClient(SUPABASE_URL, service, { auth: { persistSession: false } })

  const raw = await req.text()
  const owner = await admin.from('web_github_hooks').select('user_id, secret').eq('hook_id', hook).maybeSingle()
  if (owner.error) return reply({ error: 'query_failed' }, 500)
  if (!owner.data || !signed(raw, owner.data.secret, req.headers.get('x-hub-signature-256'))) return reply({ error: 'unauthorized' }, 401)
  if (req.headers.get('x-github-event') !== 'push') return reply({ ok: true, logged: 0 })

  const parsed = push.safeParse(payloadOf(raw, req.headers.get('content-type')))
  if (!parsed.success) return reply({ error: 'bad_request' }, 400)
  const { ref, deleted, repository, commits } = parsed.data
  const mine = commits.filter(countable).map(({ id, message, timestamp }) => ({ id, message, timestamp }))
  if (deleted || !ref.startsWith('refs/heads/') || mine.length === 0) return reply({ ok: true, logged: 0 })

  const logged = await admin.rpc('web_github_log_push', {
    p_user: owner.data.user_id, p_repo: repository.full_name.toLowerCase(), p_commits: mine,
  })
  if (logged.error) return reply({ error: 'query_failed' }, 500)
  return reply({ ok: true, logged: logged.data })
}
