# Double Check

Chess, poker and blackjack, reviewed. Three games, each with its own engine and its own bird (Rookery the rook, Magpie, Jackdaw), and one
question: did you play that well, whatever the result? `index.html` is the front door, `chess.html` is chess and `cards.html` is poker and blackjack.

**Chess:** game review in the browser with Rookery (WebAssembly). Paste a PGN or load
recent games by Chess.com / Lichess username, and every move is classified (Stunner,
Sharp, Top move, Strong, Solid, Sly, Theory, Inaccuracy, Mistake, Missed chance, Blunder), with accuracy,
an estimated game rating, an eval graph and live engine lines. Rookie the rook coaches: she
writes notes on each game, takes you through your own mistakes to find something better, and her Explain tab gives
plain-English reasons for the evaluation.

"Play moves yourself" starts an empty game instead: make both sides' moves on the board and
each one is classified as you go.

"Watch on RookieTV" turns the review into a show: Rookie talks through the whole game while
the board plays along, each move made as she says it, with captions and the browser's own
speech (on-device voices unless you pick an online one) or Alice, a natural voice that runs on
the graphics card after a 185 MB download (about 165 MB of it is kept; she needs WebGPU and is not offered on phones). She covers the
opening and its sidelines, both sides' plans, why each mistake was one, and what-ifs.

**Poker and blackjack:** play-money hands, poker against Magpie and blackjack with Jackdaw's odds. Each decision gets the same badges as a chess move, the
finished hand keeps the result apart from how well it was played, and mistakes can be retried at the table as it was.

It is a static site: no server, no build step.

The start screen has one field (a username) and one demo (a sample show); pasting a game, playing
moves and the analysis depth are under "More ways to start". `engine.html` says what Rookery is and how
strong: update its Lichess rating there and in the footer of `chess.html` now and then,
and measure its comparison with Stockfish again after an engine upgrade.

On a phone the board stays pinned above Rookie's comment while you step through the moves. The
game, username and depth survive a refresh, in that tab only.

## Run locally

```
python -m http.server 8000      # then open http://localhost:8000/
```

Tests: http://localhost:8000/tests/tests.html (add `?slow=1` for the long engine test,
`?only=chess` for one module). `python tools/run_tests.py` runs them headless with
Playwright, as CI does.

## Code map

`js/app.js` is the chess page's entry point, `js/home.js` the front door's. The folders build on each other in this order:

| Folder | What lives there |
|---|---|
| `js/chess/` | Rules and notation: `fen.js`, `chess.js` (`Board`: moves, SAN, perft), `pgn.js`, `words.js` (English for moves), `clocks.js` (time left, time per move), `games.js` (Chess.com / Lichess) |
| `js/engine/` | `engine.js` (`Engine`, `runReview`), `worker.js` + `rookery.wasm` (the engine in its Web Worker), `engines.js` (the page's workers), `score.js` (win%, score text) |
| `js/review/` | `analysis.js` (classification, accuracy), `liveReview.js` (a game still being played), `secondLook.js` (a deeper search of sacrifices marked as errors), `traps.js` (does the tempting capture backfire?), `classes.js`, `comments.js`, `exchange.js`, `openings.js` + `data/openings.txt` |
| `js/rookie/` | `rookie.js` (notes, retry rules), `show.js` (the RookieTV script), `phrases.js` (Rookie's lines), `openingTalk.js` (openings and sidelines), `why.js` (what moves do and what went wrong), `spoken.js` (moves and names read aloud), `explain.js` + `mainline.js` (Explain tab) |
| `js/cards/` | `cards.html`: `app.js` (entry), `poker.js`, `blackjack.js`, `motion.js` (dealing and everything that moves), `table.js` (the bird's panel, retry, saved numbers), `grades.js` (verdicts as move classes), `engine.js` + `worker.js` + `cards.wasm` |
| `js/look/` | `art.js` (cards, chips), `birds.js` (the three birds), `board.js`, `graph.js`, `icons.js`, `pieces.js`, `themes.js`, `settings.js`, `sounds.js`, `voice.js` (the browser's voices), `alice.js` + `aliceWorker.js` (the natural voice, from `voice/`), `reactions.js`, `music.js` (the lounge music in `music/`, rendered by `tools/music.py`) |
| `js/ui/` | `state.js`, `position.js`, `session.js` (what a refresh keeps), `nav.js`, `reviewRun.js`, `playMode.js`, `lineReview.js` (labels side-line moves), `tv.js` (RookieTV) and one module per panel (`boardPanel`, `coach`, `retry`, `moveList`, `live`, `mateSound`, `explainView`, `summaryView`, `clockView`, `gamesView`) |

## The engine

`js/engine/rookery.wasm` (1.2 MB) is Rookery with its net6 network, built from the Rookery engine repository:

```
cd web && cargo build --release     # needs: rustup target add wasm32-wasip1
```

Copy `web/target/wasm32-wasip1/release/rookery_web.wasm` over it to upgrade. A new network can
change what a centipawn means: check `CP_SCALE` in `js/engine/engine.js`, which brings the
engine's scores to the scale the move classes are tuned for.

A search blocks its worker, so stopping one early replaces the worker (`Engine._restart`).

A review shares the game between up to six engines (`teamSize` in `engines.js`), each taking
stretches of neighbouring positions. On a six-core PC that is three to four times as fast as one
engine. Over six 40-move games at depth 18 the move labels agreed with a depth 21 search as often
as one engine's did (342 and 339 of 480).

## The card engines

Magpie (poker) and Jackdaw (blackjack) live in one file. `js/cards/cards.wasm` (0.3 MB) and `data/poker.bin` (poker's trained strategy, gzipped, 7.6 MB, fetched only when poker is
opened) are built in the separate poker-blackjack repository with `web/build.sh`, which writes them as
`web/dist/engine.bin` and `web/dist/strategy.bin`. Blackjack needs no strategy file.

## Deploy

`.github/workflows/pages.yml` runs the tests (`tests.yml`) and then publishes the site to
GitHub Pages on every push to `main`. In the repository settings, set Pages > Source to
"GitHub Actions".

## Credits

Analysis by [Rookery](https://lichess.org/@/Rookery2). The 21 piece sets in `pieces/` are
open-licensed artwork from the [Lichess project](https://github.com/lichess-org/lila), each under its
own licence: see `credits.html` and `pieces/README.md`. The site is non-commercial, which the CC BY-NC-SA piece sets require. Accuracy uses Lichess's public formula; the
rest is original.
