# Strata
A turn-based multiplayer strategy game for phones, in the style of Civilization: players lead a country from an early era through real history and into the future. It is a free, private-circle game for Daniel and his friends. The goal is a finished, full-featured game they can play together, not a prototype or a commercial release. It must be built to run on Android and iPhone; it is tested on Android first, on a Google Pixel 9 Pro.

## Status
The game is complete and online for Android, and for iPhones as a web version. The iPhone app itself only runs in Apple's simulator so far. What was decided, and what is left, is in `docs/PLAN.md`.

## Commands
Needs Node 24 (22 works for everything except the Android step).
- Install: `npm ci`
- Everything that must pass before a commit: `npm run check` (lint, types and all tests, including a full-length match at every speed). `npm run format` fixes formatting.
- See it working: `npm run build && npm run shots` plays the app at the Pixel 9 Pro's size and saves pictures to `shots/`. Open them and look. `npm run combat-check` plays a staged late-game battle, with flanking, trenches and a fort, and then leads an army with a general. `npm run talks-check` goes through deals, peace terms, reputation, treaties, raiders, hired soldiers, spies, pilgrims, companies, coalitions and the World Council. `npm run map-check` turns on every map view, makes and shows marks, and visits a late match in which the sea has risen. `npm run towns-check` keeps settlements as small towns and appoints governors. `npm run rules-check` starts a match with every match rule changed. `npm run lead-check` goes through a defeat and taking over a town. `npm run parks-check` opens a national park and lets cities change sides. `npm run crisis-check` plays a plague and peoples on the move. `npm run advisor-check` asks the advisor and follows what it says. `npm run online-check` plays an online match between two phones and a real local server, messages included. `npm run web-check` plays the web version for iPhones, including offline and with a notification. `npm run web-check old` does it in the browser inside older Android phones. All twelve need Playwright.
- Those checks, apart from the online and web ones, set their scene so that a changed rule or map does not break them (rivals leave the player alone, and `tools/stage.ts` passes over maps that lack what a scene needs), so a failure is worth reading, not a reason to try another seed. To see if one holds on another map, add its number: `npm run shots -- 12`.
- `npm run long-check` plays full online matches at every speed and cuts the server off again and again, to prove that no progress is lost. It takes about six minutes. Run it after changing how matches are saved, or how a turn ends. `npm run long-check -- blitz` takes one, and `npm run long-check -- quick 12 defeat` has one player conquered. If it fails, `long-check-failures/` holds the last requests, the server's log and database, and whether the match could go on.
- Run it by hand: `npm run dev:server`, and in another terminal `VITE_SERVER_URL=http://localhost:8787 npm run dev:app`. Then open `http://localhost:5173/?as=ann` (the owner) or `?as=ben` (a friend, who needs a match code first).
- 3D models: `/opt/blender/bin/python art/blender/build.py <set>`. Setup, names, sizes and limits are in `art/README.md`. Look at a model in the game with `npm run dev:app` and `/gallery.html`.
- Backups of the live matches: the "Check match backups" workflow on GitHub checks them daily and can put back lost matches. See "Backups" in `docs/ARCHITECTURE.md`.
- Bot matches with statistics, for balance work: `npm run simulate -- standard 3 earth large hard` (speed, matches, map, size, difficulty, and match rules if any, such as `era=3,homes,power`). To see which bots are better, `npm run duel -- hard normal quick 6` lets two levels share the same matches. A folder with an older copy of the repository works in place of a level: `../old@hard` plays its Hard bots.
- Balance: `npm run balance -- blitz,quick 20 all` plays 20 matches at each of those speeds on each map, on all processor cores, and shows whether any country, start or government has an edge. See "Balance" in `docs/ARCHITECTURE.md`.
- Music and sound effects: `npm run audio` plays the scores in `tools/audio` into `packages/app/public/audio`. Only needed after changing a score, and takes about seven minutes. Name pieces to redo only those: `npm run audio -- marble tap egypt-1`. What to install is at the top of `tools/audio/build.ts`.
- App icon: change `packages/app/public/icon.svg`, then `npm run icons` makes the web and iPhone pictures from it. Android's copy is `ic_launcher_scene.xml`, with the same shapes.
- iPhone: `npm run build:ios`, then open `packages/app/ios/App/App.xcodeproj` in Xcode. Needs a Mac, so normally let GitHub's "Build and try the iPhone app" do it. It plays a practice match in the iPhone simulator, following `tools/iphone`.
- Android: `npm run build:android`, then `./gradlew assembleRelease` in `packages/app/android`. Needs the Android SDK, so normally let GitHub build it. It ends up at https://github.com/danielwilkinson03/Strata/releases/latest/download/Strata.apk
- Release: a merge to main reaches players only if it brings a new version. To release, raise `version` in `packages/app/package.json` and say what is new in `CHANGELOG.md`, in one pull request. Everything else merged since the last release goes out with it. See "Releasing a new version" in `docs/ARCHITECTURE.md`.
- `npm run update-check -- <old app> <new app>` installs a new Android version over the old one on a virtual phone and checks that nothing is lost. It needs one running, so normally let GitHub do it: every pull request does.
- `npm run widget-check -- <test build>` tries the Android home screen widget on a virtual phone. It needs one running, so normally let GitHub's "Try the Android widget" do it.

## Layout
- `packages/engine` (rules, bots, content), `packages/match` (one match, saving, turn limit), `packages/server` (Cloudflare), `packages/app` (React, Three.js, Capacitor), `art` (the Blender files that make every 3D model), `tools` (`tools/online` sets up and updates the live server).
- `art/README.md`: how models are made. Read before adding or changing anything drawn on the map.
- `packages/app/src/portraits`: the rulers' portraits, painted by code, and what they say. See all of them with `npm run dev:app` and `/portraits.html`.
- `packages/app/src/styles.css`: the game's look, "Layers of time". Its first lines hold every colour, the two typefaces and the stripes of earth. New screens use those names (`var(--gold)`, `var(--title)`, `var(--cut)`), never fixed colours. Text needs a contrast of at least 4.5 to 1. The main menu is `screens/home.css` and `Earth.tsx`.
- `docs/ARCHITECTURE.md`: how a turn works and what keeps it fair. Read before changing the engine, match or server.
- `docs/PLAN.md`: the remaining pieces, their order and the choices made. Tick a piece off in the pull request that finishes it.
- `docs/PRODUCT.md`: what this is for and how to settle a product question. Read before adding or changing a feature.
- `docs/CREDITS.md`: the source and licence of every asset. Add to it when adding one.
- `CHANGELOG.md`: what is new in each version, in words for players. It becomes the text of the release. `README.md` tells friends how to get and update the game.
- `docs/SECURITY.md`: what must stay safe. Read before touching saved data, permissions, sign-in, network code or build automation.

## Rules
### Matches
- A match has 5 seats. Seats not taken by real players when it starts are filled by bots.
- All players play the same turn at once. The next turn starts when every seat has confirmed. A bot finishes the turn for any player who has not confirmed 12 hours after it started. That counts as confirming, so the server then rejects anything more from that player for that turn. The server keeps this deadline, and it must survive a restart. The one exception to the 12 hours is a match night: a shorter time that every real player taking part has agreed to, and that any of them can end.
- In peace, moves happen at once when confirmed, and are final. New cities, and the moves of Settlers and Workers, always do. Whoever confirms first gets a contested spot. See `turn/now.ts`.
- Attacks, the moves of armies at war, and anything else that affects or could clash with another player are stored as orders and resolved together with everyone else's when the turn ends. The order in which requests arrive must never decide those clashes. Actions that affect only the player's own country may resolve at once.
- Ending a turn is saved completely or not at all, happens exactly once per turn, and finishes by itself after a server restart. Test a crash during it and two last confirmations arriving together.
- On days a player has marked as away, a bot plays for them, as it does for someone who left. No other person can take over a seat.
- Match speed is chosen per match. Keep speed-dependent numbers in data, not scattered through the code.
- Never lose match progress. Save every accepted action on the server before showing its result to the player.
- Any change to the saved-match format must include a migration and a test that loads a match saved in the old format.
- No match ends because of its number of turns. `GameState.turnLimit` only says how many to expect, and the calendar goes by it: anything with a date must still make sense long after it. A match ends when someone wins.
- The game must support matches of several hundred turns. Keep an automated test that plays well past the expected turns with bots at every speed.

### Fairness
- The server decides every result. The app only sends requests and shows what the server returns. The one exception is a practice match against bots, which runs on the phone.
- Do all random rolls on the server. Never send the app a random seed or a result that has not happened yet.
- Send each player only what that player is allowed to see. Hiding it on screen is not enough. Other players' current-turn actions and orders, including moves that have already happened, stay hidden from players and bots until the turn ends: `veil.ts` takes them back out of what each player is shown and judged by.
- Results are final. No undo, reload or restart may reverse an action once its result is known, and a confirmed turn cannot be reopened.
- Bots follow the same rules and see the same limited information as a player.
- No country is favoured, except in a match with realistic power. That is off unless chosen, and the screen says it isn't fair.
- Every new action or screen that uses match data needs a test that a player cannot act after confirming, act on a turn that is not the current one, act for another player or receive another player's hidden information.

### Content and platform
- No ads, purchases or paid mechanics.
- Base eras, landmarks, artifacts, leaders and technologies on real history. Record a source for each historical fact used in the game.
- Do not copy names, art, text, music or code from Civilization or any other game. Record the licence of every third-party asset.
- Do not add an Android-only dependency to shared code unless there is an iPhone equivalent.

### Repository
- This repository is public on purpose. Anything committed can be read by anyone.
- Never commit secrets, API keys, signing keys, passwords, players' personal details or any other sensitive information. Use environment variables or GitHub secrets.

## Keeping this file current
- When a change alters commands, layout or rules, update this file in the same commit.
- Delete lines that reference files or commands that no longer exist.

## Owner
- Daniel is not a developer. After any build or test, summarize in plain English: what ran, whether it passed, and anything he must check on his Pixel 9 Pro.
