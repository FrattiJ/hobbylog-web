// Bump APP_VERSION and add an entry when shipping tester-visible changes — the
// "What's New" popup fires for anyone whose last-seen version is older.
export const APP_VERSION = '0.14.2'

// A release's headline changes, walked through one at a time before the full
// list. Each step pairs a short claim with a miniature of the page it is about;
// `preview` names one of the miniatures in components/WhatsNew.tsx. Keep it to
// three or four steps: this is the part people actually read. The last step's
// button takes them to `cta.href`, so end on the page most worth opening.
export type TourPreview = 'covers' | 'stats' | 'shelf' | 'timeline' | 'plan' | 'lists'
export interface TourStep { title: string; body: string; preview: TourPreview; previewLabel: string }
export interface Tour { steps: TourStep[]; cta: { label: string; href: string } }

export interface ChangelogEntry { version: string; date: string; items: string[]; tour?: Tour }

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.14.2',
    date: 'Dec 2026',
    items: [
      'A workout is dated the day you log its first set, even if the app has been open since an earlier day. If the session is dated any day but today, the bar at the top says so',
      'Coming back to an unfinished workout keeps the sets you logged, instead of loading that day\'s routine over them',
    ],
  },
  {
    version: '0.14.1',
    date: 'Dec 2026',
    items: [
      'A project can name a GitHub repository under Edit Details. Once its webhook is added, each day you push commits becomes a session, with your commit messages as the note and a time estimated from the gaps between commits',
      'Time I Have puts what you are already in the middle of first, when the sitting is long enough to finish it',
      'Your Taste follows the hobby filter: pick a hobby and the genres, numbers and lengths are that hobby\'s',
      'On a phone, Menu opens as a sheet from the bottom bar, right above the button. Hobbies are a grid of large buttons; press Menu again, tap outside or swipe down to close it',
      'On a phone: Log a Session opens on what you have in progress and the screen no longer moves behind it, the tabs on What Next only slide sideways, and the date and minutes fields at the end of a workout no longer overlap',
    ],
  },
  {
    version: '0.14.0',
    date: 'Dec 2026',
    items: [
      'Friends has a feed of what your friends finish, with their reviews and ratings. Find people with your invite link, by typing 3 or more letters of a name, or from friends of your friends',
      'Taste match is measured on a friend\'s 10 highest-rated titles that you have rated too, and their profile lists those 10 with your rating beside each',
      'Fitness starts with one Start Workout button. Tick a set to log it (an empty row takes last time\'s numbers), a rest timer starts, and a beaten personal record gets called out. The streak now counts weeks you hit your workout target, so rest days never break it',
      'What Next learns from everything you read, watch and play, so games get suggested from your books, shows and anime. Your Taste shows what it thinks you love and avoid, and Wrong or Not for Me corrects it',
      'Plan starts from the hours you actually log each week; say whether the coming weeks look lighter or busier. Finish or Drop is gone, and Profile and Settings are now two pages, with Settings in sections',
    ],
  },
  {
    version: '0.13.0',
    date: 'Dec 2026',
    items: [
      'A new layout: Home, Search (or press /) and What Next lead the sidebar, with Add and Log side by side at the top. On a phone, Home, What Next, Add, Log and Menu sit along the bottom of the screen',
      'Home is down to four parts: what you are in the middle of (each with its own Log button), the month so far, your library in figures, and what you finished lately',
      'Entry pages show first and edit second: status, progress and rating save the moment you change them, Log Session opens the same Log as every other Log button, and dates, totals, visibility and Delete live under Edit Details',
      'Notes are always open on an entry and save as you type. Anything you finish gets its own review, started from your notes or written fresh; friends see the review, and only you can see your notes',
      'On a phone, sorting and filtering a library sits behind one Filters button; Add starts with the search; and every screen now shares the same buttons, tabs, cards and fields in both themes',
    ],
  },
  {
    version: '0.12.3',
    date: 'Dec 2026',
    items: [
      'Reading pace in Settings: time yourself on one page (there is a stopwatch) and every book estimate uses your speed instead of the default 90 seconds a page',
      'A book you are reading shows how long the rest will take at your pace, under its progress bar',
    ],
  },
  {
    version: '0.12.2',
    date: 'Dec 2026',
    items: [
      'Recipes have a Servings field, shown beside the cook time and included in the export',
    ],
  },
  {
    version: '0.12.1',
    date: 'Nov 2026',
    items: [
      'Books log by the page you got to, not the pages you read. Hobbylog works out the count from where your last log left off',
      'Starting to log a book you are already part way through? Set From to where you were, and only what you read after that counts',
    ],
  },
  {
    version: '0.12.0',
    date: 'Nov 2026',
    tour: {
      steps: [
        {
          title: 'A Timeline of everything.',
          body: 'What you started, finished and logged, newest first, across every hobby. The notes you write when you log a session are there too, and the latest one shows on your dashboard as where you left off.',
          preview: 'timeline',
          previewLabel: 'A month on the timeline: a finished book with its rating, a session on a game with a note, and a show that was started.',
        },
        {
          title: 'Plan to a date.',
          body: 'In What Next, say how many hours a week you have and when you want to be done. The plan fills that time from what you own and gives each thing the day it would be finished.',
          preview: 'plan',
          previewLabel: 'A plan of four things between today and a goal date, drawn as one bar with a segment for each, and the dates each would be finished.',
        },
        {
          title: 'Lists that cross hobbies.',
          body: 'Group a film, a game and a book under one name, see how far through the list you are, and share it with friends if you want to. One entry can be in as many lists as you like.',
          preview: 'lists',
          previewLabel: 'A list holding a book, a show and two games, with a bar showing two of four finished.',
        },
      ],
      cta: { label: 'Open your Timeline', href: '/timeline' },
    },
    items: [
      'New Timeline page: everything you started, finished and logged, newest first, across every hobby, with search, a filter for what to show, and a way to go back to any month',
      'The notes you write when logging a session appear on the Timeline, and a big import shows as one line instead of hundreds',
      'Where you left off: your latest session note shows under what you have in progress on the dashboard, and at the top of the entry page',
      'Plan to a date, in What Next: set your hours a week and a finish date, choose Balanced, More Finishes or Longer Ones, and see what fits with the day each thing would be done',
      'Save a plan to track it: how many are finished, the hours you have logged against it, and whether you are on track for the date',
      'New Lists page: group entries from any hobby under your own name, reorder them, and see how much of the list is finished',
      'Add an entry to a list from its own page, and share a list with friends. Shared lists show on your profile; private entries stay hidden',
      'Filter a hobby page by length and by genre. Length bands fit the hobby: hours for games, shows and books, running time for films, cook time for recipes',
      'Sort films, shows, books and recipes by length, the way games already sorted by time to beat',
      'A shorter menu: Shelf, Timeline and Stats now sit together under History, with tabs to move between them',
      'Finished it more than once? Log another finish or start it again from the entry page. Each time keeps its own date on your Shelf, in Stats and on the Timeline',
      'Fitness: swap an exercise mid-session. Machine taken? Tap Swap on its card for other exercises that train the same muscle, yours first with what you did last time. Your routine is not changed',
      'Fitness: a body map of the muscles you trained, shown when you finish a workout and on each session in History',
      'Fitness: your own exercises now have a main muscle. It is filled in from the name where it can be, and you can set or correct it under Routines, Your Exercises',
    ],
  },
  {
    version: '0.11.0',
    date: 'Nov 2026',
    tour: {
      steps: [
        {
          title: 'Your library, by cover.',
          body: 'Hobby pages open as a wall of cover art, and every status tab shows how many entries it holds. The compact list is one toggle away.',
          preview: 'covers',
          previewLabel: 'A games library drawn as a grid of covers, with tabs for wishlist, backlog, in progress and completed.',
        },
        {
          title: 'Stats that follow time.',
          body: 'See what you finished and added each month, whether the pile grew or shrank, and how many months of backlog you have at your own pace.',
          preview: 'stats',
          previewLabel: 'A chart of entries finished and added over six months, above three figures: months of backlog, finish rate and typical days to finish.',
        },
        {
          title: 'A Shelf for what you finished.',
          body: 'Everything you have completed, grouped by year with your ratings. Finish dates can be edited now, so older entries land in the right year.',
          preview: 'shelf',
          previewLabel: 'A shelf for 2026 showing four finished entries with their ratings and finish dates.',
        },
      ],
      cta: { label: 'Open your Shelf', href: '/shelf' },
    },
    items: [
      'A cleaner, easier-to-read look: a new typeface for everything you read, larger text and plainer wording throughout',
      'Your library as covers: hobby pages open as a wall of cover art, with a toggle back to the compact list',
      'New Shelf page: everything you have finished, grouped by year, with your ratings',
      'Wishlist: a new status for games, books and projects you do not have yet. They stay out of your backlog ranking and What Next until you move them',
      'Status tabs now show how many entries each one holds',
      'Pinch-to-zoom works on phones, keyboard focus is visible everywhere, and reduced-motion settings are respected',
      'A new front page for visitors who are not signed in',
      'What Next and Fitness are laid out for both phones and wide screens: suggestion cards two across, larger tabs, compact set grids',
      'Filters, tabs and sort order are part of the page address, so a view can be bookmarked, shared or reloaded',
      'Deleting asks in a proper dialog that says what goes with it, including sessions, photos, friends and goals that used to vanish at once',
      'Big libraries open faster: entries load in batches as you scroll',
      'The light theme now has readable accent colors',
      'Dates you can set: every entry shows when it was added, started and finished, and all three can be edited. Set them when adding something you finished earlier',
      'Missing finish dates can be filled in for many entries at once: on a hobby page choose Completed, then Select, then Set Finish Date. You can also sort by finish date',
      'Stats is rebuilt around time: what you finished and added each month, whether the pile grew or shrank, hours logged and which hobby they went to, with a period you choose',
      'New library figures: months of backlog at your pace, typical days to finish, finish rate, the spread of your ratings, and what has waited longest',
      'The dashboard leads with what you are in the middle of, then the month so far, and shows what you finished most recently',
      'Entry pages show how many other people track the same title, how many finished it and how they rated it',
      'What\'s New opens as a short tour of the headline changes, with the full list one click away',
      'Password fields have a show button, and creating an account spells out what other people can and cannot see',
    ],
  },
  {
    version: '0.10.1',
    date: 'Nov 2026',
    items: [
      'New hobby: Cooking. Save recipes with ingredients, steps, a rating and notes for next time, plus optional difficulty and time to cook',
      'Tag recipes as breakfast, lunch, dinner, entree, dessert and more, then filter by tag',
      'Tick off ingredients and steps as you cook, and log each time you make a recipe',
      'Turn Cooking on under Settings, Tracked Hobbies',
      'Forgot your password? The sign-in screen can now email you a link to choose a new one',
      'Change your password any time from Settings, under Account',
    ],
  },
  {
    version: '0.10.0',
    date: 'Oct 2026',
    items: [
      'New "What Next" page — suggestions built entirely from your own library, with the reasoning shown',
      'Next Up picks from your backlog: your ranking still leads, but it gets corrected for what you actually finish',
      'Finish or Drop calls out anything you started and abandoned, with a verdict and the hours left',
      'Discover suggests new titles — rationed against how buried your backlog already is, so it never just piles more on',
      'The engine learns your length tolerance: if you finish short games and bail on 80-hour ones, it stops suggesting 80-hour ones',
      'Genres now come down from every catalog (films, TV, books, manga), plus whether a show has actually ended',
      'Every suggestion says why — genre affinity, your finish rate at that length, and your own pace in hours per week',
      'Idle-since dates for Steam games now come from Steam itself, so a sync no longer makes an abandoned game look freshly played',
      'Housekeeping writes (genre backfill, time-to-beat lookups, Steam appid linking) no longer count as activity on an entry',
    ],
  },
  {
    version: '0.9.0',
    date: 'Sep 2026',
    items: [
      "Export everything to a spreadsheet — pick your hobbies, get an Excel workbook with a sheet each, or CSVs",
      "Browse everyone on Hobbylog instead of having to know someone's exact username first",
      "Take back a friend request you sent by mistake",
      "Much lighter on your phone's battery — opening a page used to fire dozens of needless requests",
      "Fitness: a routine's target sets and reps now show when you load it, instead of an empty grid",
      "Fitness: rename, re-measure or remove exercises — custom ones used to be write-once",
      "Fitness: log your bodyweight whenever you actually weigh yourself — first thing in the morning, on a rest day — instead of only while finishing a workout, and see it charted over time",
      "Fitness: set a goal bodyweight — going up or coming down — and it completes itself the moment you log a weigh-in that reaches it",
      "Fitness: edit a logged workout — fix a wrong date, duration, set or note without deleting the session",
      "Fitness: Progress now totals the volume you have lifted and the time you have trained, in place of two stats the heatmap already showed",
      "Fitness: the progress picker lists only lifts you've actually logged",
      "Fitness: goals can name any exercise in the catalog, not just ones you've already done",
      "Fitness: the consistency heatmap opens on today, and the scrollbars are gone from it and the tab bar",
    ],
  },
  {
    version: '0.8.0',
    date: 'Aug 2026',
    items: [
      'Fitness is now a real workout tracker — build routines, log every set, chase records',
      'Build routines from a built-in catalog of 873 exercises, or type in your own',
      'Exercises track what actually fits them: weight × reps, reps, a timed hold, or time + distance for runs',
      'Last session\'s numbers show up as you log, so you always know what to beat',
      'Setup notes per exercise — seat position, incline, grip — carried forward until you change them',
      'Personal records tracked automatically — heaviest lift, estimated 1RM, best pace, longest hold',
      'Progress charts per exercise, plus a consistency heatmap and workout streaks',
      'Schedule routines to a weekday — one loads itself on the Today tab, and if two share a day you pick which',
      'Set fitness goals ("Bench 225", "sub-8:00 mile") that tick over the moment you hit them, or plain reminders you check off',
      'An unfinished workout is saved as you go, so a refresh mid-session won\'t lose it',
    ],
  },
  {
    version: '0.7.0',
    date: 'Aug 2026',
    items: [
      'Projects: build checklists that drive your % progress (great for gundams, art, builds)',
      'Backlog Priority — one ranked list across every hobby for "what do I tackle next?"',
      'Per-entry privacy: mark any entry private so friends don\'t see it',
      'Audiobooks now pull real listening length + narrator from Audible',
      'Games: a Sync Steam button (playtimes + new purchases) that follows your settings',
      'Select multiple entries to delete or change status in one go',
      'Upload your own cover image when adding an entry',
      'Tap a friend\'s item for a full read-only card with their photos',
      'Installable on your phone, smoother mobile scrolling, and clearer session logging',
    ],
  },
  {
    version: '0.6.0',
    date: 'Aug 2026',
    items: [
      'Friends feed — recent activity, reviews & ratings, filters, and an "in common" view',
      'Add any friend\'s item straight to your own backlog',
      'Profile avatars throughout the app',
      'Games now use IGDB: real completion times (rushed / main / 100%) and box-art covers',
      'Adjustable display size (compact → large) in Settings',
      'Send bug reports & feature ideas from Settings',
    ],
  },
]

const SEEN_KEY = 'hobbylog-seen-version'

// Unseen when the stored version isn't the current one (null → true, so existing
// testers see the notes on rollout). New signups get marked current on onboarding.
export function hasUnseenChangelog(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(SEEN_KEY) !== APP_VERSION
}

export function markChangelogSeen() {
  if (typeof window !== 'undefined') localStorage.setItem(SEEN_KEY, APP_VERSION)
}
