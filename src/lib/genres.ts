// One genre vocabulary across every hobby. Each catalog words genres its own
// way ("Science Fiction & Fantasy" for a book, "Sci-Fi & Fantasy" for a show,
// "Role-playing (RPG)" for a game), so taste learned from your books never met
// a game's genres. Everything is read into these canonical tags first, and
// turned back into each catalog's own names only when asking it for titles.

const ALIASES: Record<string, string> = {
  'science fiction': 'sci-fi', 'sci-fi': 'sci-fi', 'scifi': 'sci-fi', 'sf': 'sci-fi', 'space opera': 'sci-fi', 'space': 'sci-fi',
  'fantasy': 'fantasy', 'sword': 'fantasy', 'sorcery': 'fantasy', 'epic fantasy': 'fantasy', 'high fantasy': 'fantasy',
  'dragons': 'fantasy', 'mythical creatures': 'fantasy', 'fairy tales': 'fantasy', 'magic': 'fantasy',
  'action': 'action', 'hack and slash': 'action', "beat 'em up": 'action', 'arcade': 'action',
  'adventure': 'adventure',
  'thriller': 'thriller', 'suspense': 'thriller', 'psychological': 'thriller',
  'mystery': 'mystery', 'detective': 'mystery',
  'crime': 'crime',
  'horror': 'horror',
  'paranormal': 'supernatural', 'supernatural': 'supernatural', 'urban fantasy': 'supernatural',
  'comedy': 'comedy', 'humorous': 'comedy', 'humor': 'comedy', 'humour': 'comedy',
  'romance': 'romance', 'love': 'romance', 'dystopia': 'dystopian',
  'drama': 'drama',
  'war': 'war', 'military': 'war', 'warfare': 'war', 'war & politics': 'war',
  'history': 'history', 'historical': 'history', 'historical fiction': 'history',
  'animation': 'animation', 'anime': 'animation',
  'family': 'family', 'kids': 'family', 'children': 'family',
  'role-playing (rpg)': 'rpg', 'role-playing': 'rpg', 'rpg': 'rpg', 'jrpg': 'rpg',
  'shooter': 'shooter',
  'strategy': 'strategy', 'real time strategy (rts)': 'strategy', 'turn-based strategy (tbs)': 'strategy', 'tactical': 'strategy',
  'puzzle': 'puzzle',
  'platform': 'platformer', 'platformer': 'platformer',
  'racing': 'racing',
  'sport': 'sports', 'sports': 'sports',
  'simulation': 'simulation', 'simulator': 'simulation',
  'fighting': 'fighting',
  'survival': 'survival', 'stealth': 'stealth', 'open world': 'open world', 'sandbox': 'open world',
  'post-apocalyptic': 'post-apocalyptic', 'dystopian': 'dystopian', 'cyberpunk': 'cyberpunk',
  'superhero': 'superhero', 'superheroes': 'superhero', 'mecha': 'mecha', 'slice of life': 'slice of life',
  'epic': 'epic', 'music': 'music', 'western': 'western', 'documentary': 'documentary',
  'point-and-click': 'point-and-click', 'visual novel': 'visual novel', 'indie': 'indie',
  'card & board game': 'card game', 'card game': 'card game', 'board game': 'card game',
  'moba': 'moba', 'quiz/trivia': 'quiz', 'trivia': 'quiz', 'pinball': 'action',
  'ecchi': 'ecchi', 'mahou shoujo': 'magical girl', 'magical girl': 'magical girl',
  'educational': 'educational', 'kids & family': 'family', 'reality': 'reality', 'talk': 'talk', 'soap': 'soap',
  'tv movie': 'tv movie', 'news': 'news', 'biography': 'biography', 'memoir': 'biography',
  'self-help': 'self-help', 'cooking': 'cooking', 'poetry': 'poetry', 'philosophy': 'philosophy',
}

// Tags so common they separate nothing: nearly every film is a drama and
// every game an adventure. They stay out of a taste so it leads with what is
// distinctive about you.
const IGNORED = new Set(['adventure', 'drama'])

// OpenLibrary files subjects as "Fantasy fiction", "Thrillers", "Horror tales".
const SUFFIX = /\s+(?:fiction|stories|tales|novels|books)$/

function lookup(t: string): string | undefined {
  if (ALIASES[t]) return ALIASES[t]
  const bare = t.replace(SUFFIX, '')
  if (ALIASES[bare]) return ALIASES[bare]
  const single = bare.endsWith('ies') ? `${bare.slice(0, -3)}y` : bare.replace(/s$/, '')
  return ALIASES[single]
}

const KNOWN = new Set(Object.values(ALIASES))

/** Read genre or theme strings from any catalog into canonical tags, each once. */
export function canonicalTags(...raw: unknown[]): string[] {
  const out: string[] = []
  // Only the shared vocabulary counts: a stray subject heading ("health",
  // "urban") is noise in a taste, not a genre.
  const add = (t: string) => { if (t && KNOWN.has(t) && !IGNORED.has(t) && !out.includes(t)) out.push(t) }
  for (const r of raw) {
    const parts = Array.isArray(r) ? r : typeof r === 'string' ? [r] : []
    for (const p of parts) {
      if (typeof p !== 'string') continue
      for (const piece of p.split(/[,/|]/)) {
        const whole = piece.trim().toLowerCase()
        if (!whole || whole.length > 40) continue
        const direct = lookup(whole)
        if (direct) { add(direct); continue }
        // "Science Fiction & Fantasy", "Action & Adventure": each half on its own.
        for (const half of whole.split(/\s*(?:&|\band\b)\s*/)) {
          const h = half.trim()
          if (h) add(lookup(h) ?? h)
        }
      }
    }
  }
  return out
}

type Catalog = 'igdb' | 'tmdb-movie' | 'tmdb-tv' | 'anilist' | 'openlibrary'

// Canonical tag → the name each catalog files it under. Missing means the
// catalog has nothing to filter by for that tag.
const NAMES: Record<Catalog, Partial<Record<string, string[]>>> = {
  igdb: {
    'sci-fi': ['Science fiction'], fantasy: ['Fantasy'], action: ['Action'], adventure: ['Adventure'], thriller: ['Thriller'],
    mystery: ['Mystery'], horror: ['Horror'], comedy: ['Comedy'], drama: ['Drama'], war: ['Warfare'], history: ['Historical'],
    rpg: ['Role-playing (RPG)'], shooter: ['Shooter'], strategy: ['Strategy'], puzzle: ['Puzzle'], platformer: ['Platform'],
    racing: ['Racing'], sports: ['Sport'], simulation: ['Simulator'], fighting: ['Fighting'], survival: ['Survival'],
    stealth: ['Stealth'], 'open world': ['Open world'], romance: ['Romance'], supernatural: ['Horror'], crime: ['Thriller'],
  },
  'tmdb-movie': {
    'sci-fi': ['Science Fiction'], fantasy: ['Fantasy'], action: ['Action'], adventure: ['Adventure'], thriller: ['Thriller'],
    mystery: ['Mystery'], crime: ['Crime'], horror: ['Horror'], comedy: ['Comedy'], romance: ['Romance'], drama: ['Drama'],
    war: ['War'], history: ['History'], animation: ['Animation'], family: ['Family'], music: ['Music'], western: ['Western'],
    documentary: ['Documentary'], supernatural: ['Horror'],
  },
  'tmdb-tv': {
    'sci-fi': ['Sci-Fi & Fantasy'], fantasy: ['Sci-Fi & Fantasy'], action: ['Action & Adventure'], adventure: ['Action & Adventure'],
    mystery: ['Mystery'], crime: ['Crime'], comedy: ['Comedy'], drama: ['Drama'], war: ['War & Politics'], animation: ['Animation'],
    family: ['Family'], western: ['Western'], documentary: ['Documentary'], thriller: ['Mystery'],
  },
  anilist: {
    'sci-fi': ['Sci-Fi'], fantasy: ['Fantasy'], action: ['Action'], adventure: ['Adventure'], thriller: ['Thriller'],
    mystery: ['Mystery'], horror: ['Horror'], comedy: ['Comedy'], romance: ['Romance'], drama: ['Drama'], sports: ['Sports'],
    supernatural: ['Supernatural'], mecha: ['Mecha'], 'slice of life': ['Slice of Life'], music: ['Music'],
  },
  openlibrary: {
    'sci-fi': ['science fiction'], fantasy: ['fantasy'], thriller: ['thrillers'], mystery: ['mystery'], crime: ['crime'],
    horror: ['horror'], comedy: ['humor'], romance: ['romance'], history: ['historical fiction'], war: ['war'],
    supernatural: ['paranormal'], dystopian: ['dystopias'], adventure: ['adventure'], epic: ['epic fantasy'],
  },
}

/** The catalog's own genre names for canonical tags, in order, each once. */
export function catalogGenres(tags: string[], catalog: Catalog): string[] {
  const out: string[] = []
  for (const t of tags) for (const n of NAMES[catalog][t] ?? []) if (!out.includes(n)) out.push(n)
  return out
}
