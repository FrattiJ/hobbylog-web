'use client'

import { HOBBY_MAP } from '@/lib/hobbies'
import type { TasteProfile, TasteCorrections } from '@/lib/taste'
import type { HobbyCategory } from '@/types/database'

// Your Taste: what What Next believes about you, in plain words, with the
// evidence behind each claim and a way to correct it. Corrections apply to
// every suggestion at once.

const LOVE = 0.25
const titleCase = (t: string) => (t === 'rpg' ? 'RPG' : t === 'sci-fi' ? 'Sci-fi' : t.charAt(0).toUpperCase() + t.slice(1))

export default function TastePanel({ profile, hobbies, only, backlogHours, corrections, onCorrect, missingData, enriching, onEnrich }: {
  profile: TasteProfile
  hobbies: HobbyCategory[]
  /** The hobby the page is narrowed to: its own genres, numbers and lengths. */
  only: HobbyCategory | null
  /** Hours waiting in the backlog of the hobbies shown. */
  backlogHours: number
  corrections: TasteCorrections
  /** Missing until saved corrections load. */
  onCorrect?: (next: TasteCorrections) => void
  missingData: number
  enriching: { done: number; total: number } | null
  onEnrich: () => void
}) {
  const own = only ? profile.byCategory[only] : null
  const genres = only ? own?.genres ?? [] : profile.crossGenres
  const hobby = only ? HOBBY_MAP[only] : null
  const plural = hobby?.pluralLabel.toLowerCase()
  const loves = genres.filter((g) => g.score >= LOVE && !corrections.neutral.includes(g.tag)).slice(0, 8)
  const avoids = genres.filter((g) => g.score < 0)
  const weeks = profile.pace.hoursPerWeek > 0 ? backlogHours / profile.pace.hoursPerWeek : null
  // Your pace is measured across every hobby, so one hobby's backlog stays in hours.
  const backlog = weeks != null && !only ? `${Math.round((weeks / 4.345) * 10) / 10} mo` : `${Math.round(backlogHours)}h`
  const without = (list: string[], tag: string) => list.filter((t) => t !== tag)
  const notForMe = (tag: string) => onCorrect?.({ avoid: [...without(corrections.avoid, tag), tag], neutral: without(corrections.neutral, tag) })
  const wrong = (tag: string) => onCorrect?.({ avoid: without(corrections.avoid, tag), neutral: [...without(corrections.neutral, tag), tag] })
  const undo = (tag: string) => onCorrect?.({ avoid: without(corrections.avoid, tag), neutral: without(corrections.neutral, tag) })
  const corrected = [...corrections.avoid.map((t) => ({ t, kind: 'Not for me' })), ...corrections.neutral.map((t) => ({ t, kind: 'Ignored' }))]

  return (
    <div className="taste">
      <dl className="figures">
        <div><dt>Your pace</dt><dd>{profile.pace.hoursPerWeek ? `${profile.pace.hoursPerWeek}h` : 'Not yet'}</dd><span className="fig-note">a week, from what you log</span></div>
        <div><dt>{hobby ? `${hobby.label} backlog` : 'Backlog'}</dt><dd>{backlog}</dd><span className="fig-note">{only ? 'waiting to be started' : 'at your pace'}</span></div>
        <div><dt>Evidence</dt><dd>{only ? own?.sample ?? 0 : profile.totalEvidence}</dd><span className="fig-note">{plural ?? 'titles'} finished or dropped</span></div>
      </dl>

      {missingData > 0 && (
        <div className="card taste-gap">
          <p>{enriching
            ? `Looking up genres: ${enriching.done} of ${enriching.total}…`
            : `${missingData} ${missingData === 1 ? 'entry has' : 'entries have'} no genres yet, so they can't teach the model anything.`}</p>
          <button type="button" className="btn btn-sm" onClick={onEnrich} disabled={!!enriching}>{enriching ? 'Working…' : 'Fill In Genres'}</button>
        </div>
      )}

      <section className="card" aria-labelledby="taste-loves">
        <h2 id="taste-loves" className="card-title">What you love</h2>
        <p className="hint" style={{ margin: '2px 0 12px' }}>{plural
          ? `From your ${plural}, with a lighter pull from your other hobbies. The counts are ${plural} only.`
          : 'Across everything you read, watch and play. These lead every suggestion, games included.'}</p>
        {loves.length === 0 ? <p className="hint">{plural ? `Finish and rate a few more ${plural} and this fills in.` : 'Finish and rate a few more things and this fills in.'}</p> : (
          <ul className="taste-list">
            {loves.map((g) => (
              <li key={g.tag} className="taste-row">
                <span className="taste-tag">{titleCase(g.tag)}</span>
                <span className="taste-bar" aria-hidden="true"><span style={{ width: `${Math.round(g.score * 100)}%` }} /></span>
                <span className="taste-why">{g.finished} finished{g.avgRating != null ? ` · avg ${g.avgRating.toFixed(1)}` : ''}</span>
                <span className="taste-actions">
                  <button type="button" className="btn btn-ghost btn-sm" disabled={!onCorrect} onClick={() => wrong(g.tag)} title="Take this out of the model">Wrong</button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={!onCorrect} onClick={() => notForMe(g.tag)} title="Never suggest this genre">Not for Me</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {avoids.length > 0 && (
        <section className="card" aria-labelledby="taste-avoids">
          <h2 id="taste-avoids" className="card-title">What you avoid</h2>
          <p className="hint" style={{ margin: '2px 0 12px' }}>Genres you dropped more than once, or told us to skip.</p>
          <ul className="taste-list">
            {avoids.map((g) => (
              <li key={g.tag} className="taste-row">
                <span className="taste-tag">{titleCase(g.tag)}</span>
                <span className="taste-why">{corrections.avoid.includes(g.tag) ? 'You said not for you' : `${g.abandoned} dropped`}</span>
                <span className="taste-actions"><button type="button" className="btn btn-ghost btn-sm" disabled={!onCorrect} onClick={() => wrong(g.tag)}>Actually Fine</button></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card" aria-labelledby="taste-length">
        <h2 id="taste-length" className="card-title">How long you go for</h2>
        <ul className="taste-list">
          {hobbies.filter((c) => profile.byCategory[c] && (!only || c === only)).map((c) => {
            const t = profile.byCategory[c]!
            const sweet = [...t.buckets].filter((b) => b.finished + b.abandoned >= 2).sort((a, b) => b.rate - a.rate)[0]
            return (
              <li key={c} className="taste-row">
                <span className="taste-tag">{HOBBY_MAP[c].pluralLabel}</span>
                <span className="taste-why" style={{ gridColumn: 'span 2' }}>
                  {t.sample === 0 ? 'Nothing finished or dropped yet: suggested from your other hobbies'
                    : `You finish ${Math.round(t.overallFinishRate * 100)}% of what you start${sweet ? ` · best at ${sweet.label}` : ''}${t.medianFinishedHours ? ` · typical ${Math.round(t.medianFinishedHours)}h` : ''}`}
                </span>
              </li>
            )
          })}
        </ul>
        {profile.lengthSensitivity > 0.05 && <p className="hint" style={{ marginTop: 10 }}>Your reviews complain about things running long, so long titles rank a little lower.</p>}
      </section>

      {corrected.length > 0 && (
        <section className="card" aria-labelledby="taste-corrections">
          <h2 id="taste-corrections" className="card-title">Your corrections</h2>
          <ul className="taste-list">
            {corrected.map(({ t, kind }) => (
              <li key={t} className="taste-row">
                <span className="taste-tag">{titleCase(t)}</span>
                <span className="taste-why">{kind}</span>
                <span className="taste-actions"><button type="button" className="btn btn-ghost btn-sm" disabled={!onCorrect} onClick={() => undo(t)}>Undo</button></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
