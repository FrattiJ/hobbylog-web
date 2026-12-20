import { supabase } from '../supabaseClient'
import { currentUserId } from '../currentUser'

// The signed-in person's side of the GitHub link: which repository an entry
// follows, their webhook address and secret, and what has arrived so far.

/** The repository an entry follows, or null. Also null before migration 0023. */
export async function getRepoLink(entryId: string): Promise<string | null> {
  const { data } = await supabase.from('web_github_links').select('repo').eq('entry_id', entryId).maybeSingle()
  return (data?.repo as string | undefined) ?? null
}

/** Point an entry at a repository ('owner/name'), or unlink it with null. */
export async function setRepoLink(entryId: string, repo: string | null): Promise<void> {
  const { error } = repo
    ? await supabase.from('web_github_links').upsert({ entry_id: entryId, user_id: await currentUserId(), repo }, { onConflict: 'entry_id' })
    : await supabase.from('web_github_links').delete().eq('entry_id', entryId)
  if (error) throw error
}

export interface GithubHook { hookId: string; secret: string }

/**
 * Your webhook address and secret, made the first time they are asked for.
 * Also records the time zone of this device, which decides the day a commit
 * counts toward.
 */
export async function ensureGithubHook(): Promise<GithubHook> {
  const user_id = await currentUserId()
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const { data, error } = await supabase.from('web_github_hooks')
    .upsert({ user_id, timezone }, { onConflict: 'user_id' })
    .select('hook_id, secret').single()
  if (error) throw error
  return { hookId: data.hook_id as string, secret: data.secret as string }
}

export interface CommitTally { count: number; latest: string | null }

/** How many of a repository's commits are logged on an entry, and when the newest was made. */
export async function getCommitTally(entryId: string, repo: string): Promise<CommitTally> {
  const { data, count, error } = await supabase.from('web_github_commits')
    .select('committed_at', { count: 'exact' })
    .eq('entry_id', entryId).eq('repo', repo).order('committed_at', { ascending: false }).limit(1)
  if (error) throw error
  return { count: count ?? 0, latest: (data?.[0]?.committed_at as string | undefined) ?? null }
}
