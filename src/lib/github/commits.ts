// Reading what GitHub sends. No I/O here: the webhook route does the writing.

/** A commit as a push payload carries it. */
export interface PushCommit {
  id: string
  message: string
  timestamp: string
  author?: { name?: string; username?: string }
  committer?: { name?: string; username?: string }
}

const REPO = /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/

/** 'owner/name' from a slug or any GitHub address of the repository, or null. */
export function parseRepo(input: string): string | null {
  const slug = input.trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
    .replace(/^git@github\.com:/i, '')
    .split(/[/?#]/).slice(0, 2).join('/')
    .replace(/\.git$/i, '')
    .toLowerCase()
  return REPO.test(slug) ? slug : null
}

const subjectOf = (message: string) => message.split('\n')[0]
const isMerge = (subject: string) => /^Merge (branch|pull request|remote-tracking branch|tag) /.test(subject)
// GitHub's Squash and Merge button commits as web-flow and ends the subject
// with the pull request's number.
const isSquash = (c: PushCommit) => c.committer?.username === 'web-flow' && /\(#\d+\)$/.test(subjectOf(c.message).trim())
const isBot = (c: PushCommit) => [c.author?.name, c.author?.username].some((n) => n?.endsWith('[bot]'))

/**
 * Whether a commit is new work of yours. A merge or squash commit repeats work
 * that was counted when its branch was pushed, and a bot's commit is not yours.
 */
export function countable(c: PushCommit): boolean {
  return !isMerge(subjectOf(c.message)) && !isSquash(c) && !isBot(c)
}
