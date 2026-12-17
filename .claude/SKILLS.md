# Skills

The skills in `.claude/skills/` and when each one runs. `CLAUDE.md` imports this file, so every Claude Code session here reads it at launch. These are copies: the source of truth is `99 Meta/Skills.md` in Jacob's obsidian-vault, so change a skill there first, then copy it here.

## Always on

**i-have-adhd** shapes every reply: the next action first, numbered steps, state restated each turn, concrete time estimates, five items at most per list. It stays on until Jacob says "stop adhd mode" or "normal mode", and then only for that session. No emojis and no em dashes in any reply.

## Every code, development or design ask

| Step | Skill | What happens |
|---|---|---|
| 1. Grill | `grilling` (`/grill-me` by hand) | Every open decision settled, five questions a round at most. Nothing is built until Jacob confirms the plan. |
| 2. Design | `impeccable` | Visual work only. It leads; any older design skills in `.claude/skills/` are reference, not a second pass. |
| 3. Build | none | The work itself. |
| 4. Judge | `jury`, or `impeccable critique` | Visual work only. `jury` scores a public page it can load, blind. `impeccable critique` covers screens behind a login. Apply the ranked fixes, highest first; one that means a redesign goes to Jacob first. |
| 5. Clean | `deslop` | Strips AI slop from the diff: needless comments, try/catch, `any` casts, deep nesting. |
| 6. Audit | `thermo-nuclear-code-quality-review` | Harsh structural review of the diff. Fix what sits inside it; anything bigger goes to Jacob as a choice, naming what it displaces. |
| 7. Bugs | `/code-review` (built into Claude Code) | The only correctness check. Last, so it sees every earlier fix. |

**Quick asks.** A fix or tweak in one or two files gets one round of at most three questions, or none when nothing is undecided, and skips step 4. "Full run" forces every step. "Skip the grill" drops step 1.

taste-skill (`design-taste-frontend`) is left out on purpose: it is for public sites that sell something, and this repo is not one.

**The diff** is this task's work: the branch against `main`, or the uncommitted changes when working on `main`.

## Order of authority

1. This repo's own `CLAUDE.md` rules.
2. i-have-adhd, over any skill's output format.
3. Each skill's own instructions, unless this file says otherwise.

Each skill folder keeps its upstream LICENSE. Sources and local changes are listed in the vault's `Skills.md`.
