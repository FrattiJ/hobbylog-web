'use client'

import { useState } from 'react'
import { accentVar } from './ui/accent'
import { MEAL_TAGS, DIFFICULTIES, linesToList, type RecipeData } from '@/lib/recipe'

// The recipe half of an entry form: meal tags, difficulty, time, ingredients
// and steps. Controlled by the parent, which decides when it gets saved.
export default function RecipeFields({ value, onChange, accent }: {
  value: RecipeData
  onChange: (next: RecipeData) => void
  accent: string
}) {
  // The textareas keep their own raw text so blank lines and half-typed rows
  // survive while typing; the parsed list is what gets handed up.
  const [ingredientsText, setIngredientsText] = useState(() => value.ingredients.join('\n'))
  const [stepsText, setStepsText] = useState(() => value.steps.join('\n'))

  function toggleTag(id: string) {
    const has = value.meal_tags.includes(id)
    onChange({ ...value, meal_tags: has ? value.meal_tags.filter((t) => t !== id) : [...value.meal_tags, id] })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...accentVar(accent) }}>
      <div className="field">
        <span className="label" id="rf-meal">Meal or course</span>
        <div className="chips" role="group" aria-labelledby="rf-meal">
          {MEAL_TAGS.map((t) => (
            <button type="button" key={t.id} className="chip" aria-pressed={value.meal_tags.includes(t.id)} onClick={() => toggleTag(t.id)}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="label" id="rf-diff">Difficulty (optional)</span>
        <div className="chips" role="group" aria-labelledby="rf-diff">
          {DIFFICULTIES.map((d) => (
            <button type="button" key={d.id} className="chip" aria-pressed={value.difficulty === d.id} style={accentVar(d.color)}
              onClick={() => onChange({ ...value, difficulty: value.difficulty === d.id ? null : d.id })}>{d.label}</button>
          ))}
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label className="label" htmlFor="rf-time">Cook time in minutes (optional)</label>
          <input id="rf-time" className="input" type="number" inputMode="numeric" min={0} value={value.cook_minutes ?? ''} placeholder="Not set"
            onChange={(e) => { const n = parseFloat(e.target.value); onChange({ ...value, cook_minutes: Number.isFinite(n) && n > 0 ? n : null }) }} />
        </div>
        <div className="field">
          <label className="label" htmlFor="rf-serves">Servings (optional)</label>
          <input id="rf-serves" className="input" type="number" inputMode="numeric" min={1} step={1} value={value.servings ?? ''} placeholder="Not set"
            onChange={(e) => { const n = parseInt(e.target.value, 10); onChange({ ...value, servings: Number.isFinite(n) && n > 0 ? n : null }) }} />
        </div>
      </div>

      <div className="field">
        <label className="label" htmlFor="rf-ing">Ingredients, one per line</label>
        <textarea id="rf-ing" className="textarea" value={ingredientsText} rows={6} spellCheck
          placeholder={'2 cups flour\n1 tsp salt'}
          onChange={(e) => { setIngredientsText(e.target.value); onChange({ ...value, ingredients: linesToList(e.target.value) }) }} />
      </div>

      <div className="field">
        <label className="label" htmlFor="rf-steps">Steps, one per line</label>
        <textarea id="rf-steps" className="textarea" value={stepsText} rows={6} spellCheck autoCapitalize="sentences"
          placeholder={'Preheat the oven to 400°F\nMix the dry ingredients'}
          onChange={(e) => { setStepsText(e.target.value); onChange({ ...value, steps: linesToList(e.target.value) }) }} />
      </div>
    </div>
  )
}
