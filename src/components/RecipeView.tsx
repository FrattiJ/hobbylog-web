'use client'

import { useState } from 'react'
import { accentVar } from './ui/accent'
import { Clock, Gauge, Check, Users } from 'lucide-react'
import { DIFFICULTIES, MEAL_TAG_LABEL, formatCookTime, type RecipeData } from '@/lib/recipe'

// The recipe as you read it while cooking: tags and timings up top, ingredients
// you can tick off as you gather them, and numbered steps.
export default function RecipeView({ recipe, accent }: { recipe: RecipeData; accent: string }) {
  // Ticks are a cooking aid for this sitting only; nothing is saved, so the
  // list is fresh the next time the recipe is opened.
  const [have, setHave] = useState<Set<number>>(new Set())
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set())
  const toggle = (set: Set<number>, i: number) => { const n = new Set(set); if (n.has(i)) n.delete(i); else n.add(i); return n }

  const difficulty = DIFFICULTIES.find((d) => d.id === recipe.difficulty)
  const time = formatCookTime(recipe.cook_minutes)
  const empty = recipe.ingredients.length === 0 && recipe.steps.length === 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, ...accentVar(accent) }}>
      {(time || recipe.servings || difficulty || recipe.meal_tags.length > 0) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {time && <span className="tag" style={accentVar('#8691a1')}><Clock size={13} aria-hidden="true" /> {time}</span>}
          {recipe.servings && <span className="tag" style={accentVar('#8691a1')}><Users size={13} aria-hidden="true" /> Serves {recipe.servings}</span>}
          {difficulty && <span className="tag" style={accentVar(difficulty.color)}><Gauge size={13} aria-hidden="true" /> {difficulty.label}</span>}
          {recipe.meal_tags.map((t) => <span key={t} className="tag">{MEAL_TAG_LABEL[t] ?? t}</span>)}
        </div>
      )}

      {empty && <p className="hint">No ingredients or steps yet. Use Edit to add them.</p>}

      {recipe.ingredients.length > 0 && (
        <div>
          <p className="label" style={{ margin: '0 0 8px' }}>Ingredients · {recipe.ingredients.length}</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {recipe.ingredients.map((ing, i) => {
              const on = have.has(i)
              return (
                <li key={i}>
                  <button type="button" role="checkbox" aria-checked={on} onClick={() => setHave((st) => toggle(st, i))}
                    style={{ display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', padding: '6px 4px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
                    <span className="tile-check" aria-hidden="true" style={{ position: 'static', width: 18, height: 18, marginTop: 2, flexShrink: 0, ...(on ? { background: 'var(--accent)', borderColor: 'var(--accent)' } : {}) }}>
                      {on && <Check size={12} />}
                    </span>
                    <span style={{ fontSize: 15, lineHeight: 1.5, color: on ? 'var(--text-dim)' : 'var(--text-hi)', textDecoration: on ? 'line-through' : 'none' }}>{ing}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {recipe.steps.length > 0 && (
        <div>
          <p className="label" style={{ margin: '0 0 8px' }}>Steps · {recipe.steps.length}</p>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {recipe.steps.map((step, i) => {
              const on = doneSteps.has(i)
              return (
                <li key={i}>
                  <button type="button" role="checkbox" aria-checked={on} onClick={() => setDoneSteps((st) => toggle(st, i))}
                    style={{ display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%', padding: '8px 4px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
                    <span className="num" aria-hidden="true" style={{ minWidth: 26, height: 26, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, border: '1px solid var(--accent)', background: on ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 12%, transparent)', color: on ? '#fff' : 'var(--text-hi)' }}>
                      {on ? <Check size={13} /> : i + 1}
                    </span>
                    <span style={{ fontSize: 15, lineHeight: 1.65, color: on ? 'var(--text-dim)' : 'var(--text-hi)' }}><span className="sr-only">Step {i + 1}: </span>{step}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </div>
  )
}
