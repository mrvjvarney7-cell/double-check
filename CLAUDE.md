# Double Check: guide for Claude

A static site that reviews chess games with the Rookery engine, and coaches poker and blackjack with
engines of their own, all as WebAssembly in the visitor's browser. No server, no build step, no dependencies. This repository and the site are **public**:
never put personal details, private paths or tokens in it.

Read `README.md` first: it has the code map, the engine and the deploy.

## Rules

- **A push to `main` goes live.** Commit locally as work is finished and ask before every push.
- Ask before adding a download, a library or an outside service.
- LF line endings, plain ES modules, short comments that say why.
- Artwork, fonts and voices need a licence that allows this use and an entry in `credits.html`.
- A new saved setting: add it to `SETTING_DEFAULTS`, mention it in `privacy.html` and update the
  test that lists the settings.

## Run and test

```
python -m http.server 8000 --bind 127.0.0.1
```

- Site: http://127.0.0.1:8000/. Tests: `/tests/tests.html`; the tab's title becomes "PASS n" or
  "FAIL n", and `window.testResults.failures` has the details. `?slow=1` adds the long engine test.
- Browsers keep old modules. After an edit, reload with Ctrl+F5, or use another port.
- 404s for `tests/pieces/...` come from the test page only.
- Look at visual changes on a wide screen and at phone width.
- After a push, wait for the GitHub Actions run, compare the live files with the commit and try the
  change on the live site.

## Decisions so far

- **One site, three games:** the glue is one question, "did you play that well?", kept apart from the
  result. All three share the top bar, panel, badges, error names, retry, themes and sounds. Scores are never
  combined: chess measures winning chances, poker chips, blackjack a share of the bet. `index.html` is the front door,
  with a tile for each game: chess larger in the middle, the card games either side.
- **Cards are play money only.** No real-money features, links to casinos or adverts for them.
- **Three engines**, each with a bird. The birds are a small detail, never the headline: Rookery the rook (chess), Magpie (poker), Jackdaw (blackjack). Each bird
  fronts its own game only. Magpie and Jackdaw speak for themselves, as "I"; Rookery's bird is called Rookie. They are drawn in
  `js/look/birds.js` with each species' own marks. Magpie and Jackdaw share one WebAssembly file; its poker notes say "the engine",
  which `inMyWords` in `grades.js` turns into "I".
- **The look** is a quiet, expensive casino: flat dark claret, ivory type, one muted brass, hairlines and space.
  No wallpaper, gold gradients, bevels or glows: an earlier version had them and looked cheap. Gloock for headings and card
  ranks, Figtree for text. Cards and chips are drawn in `js/look/art.js`; the logo is `art/logo.svg`, a spade with a pawn cut
  out of it. The front page's pictures were rendered for this site. Keep text contrast at 4.5 or more.
- **Nothing jumps.** On the card tables elements stay and only what changed moves, with transform and opacity
  (`js/cards/motion.js`). The table and the buttons keep their size, and on a phone only the bird's words scroll.
- **Dealing looks like dealing.** Cards come from a deck (poker) or a shoe (blackjack) and go round the table in turn; `timetable()` in
  `motion.js` holds the order and the pauses. A total or Magpie's answer never appears before the cards it is about.
- **Music** is off until the visitor presses the note: three lounge pieces composed and rendered by `tools/music.py`, with no samples,
  shuffled. It stops while RookieTV is on and when the tab is hidden, and carries on from page to page (`js/look/music.js`).
- **New module?** Add it to the page's `modulepreload` list (a test compares them).
- **Rookie** is the rook (the bird) who coaches chess, and only chess; "she". She calls the players White and Black, but
  names top engines, and calls the site's own engine Rookery and treats it as hers. Its Lichess account is still called Rookery2.
- **RookieTV** has one show length. She shows what goes wrong on the board, not only in words, talks
  about sidelines only once the opening is under way, and doesn't count out faraway mates.
- **Voices:** the browser's own, or Alice (Kokoro), a 185 MB download the visitor chooses. It is kept
  in the browser's Cache Storage, so Ctrl+F5 doesn't remove it.
- **Move labels** have their own names, colours and badges (Stunner, Sharp, Sly and so on), so as not
  to copy Chess.com's. Sacrifices first marked as errors get a second, deeper look.
- **Reviews** share the game between up to six engines (`teamSize`). Labels were as reliable as with
  one engine, so the depth stayed the same. Live lines and "Play moves yourself" use one engine.
- **Backgrounds** are drawn in code (`js/look/backdrops.js`), faint enough for the text over them;
  Plain is the default.
