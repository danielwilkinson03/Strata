# Strata

A turn-based multiplayer strategy game for phones, in the style of Civilization: players lead a country from an early era through real history and into the future. It is a free, private-circle game for Daniel and his friends. The goal is a finished, full-featured game they can play together, not a prototype or a commercial release. It must be built to run on Android and iPhone; it is tested on Android first, on a Google Pixel 9 Pro.

## Status

No game code yet. The framework, server and hosting have not been chosen. The first build must fill in Commands and Layout below.

## Commands

- Install, build, test, run: none yet. Add the exact commands with the first build.
- Tests must be runnable with one command, and run before every commit.
- See it working: no way yet. The first build must include a way for Claude to open the app and take pictures of it without Daniel's phone, at the Pixel 9 Pro's screen size.

## Layout

- `docs/PRODUCT.md`: what this is for and how to settle a product question. Read before adding or changing a feature.
- `docs/SECURITY.md`: what must stay safe. Read before touching saved data, permissions, sign-in, network code or build automation.

## Rules

### Matches

- A match has 5 seats. Seats not taken by real players when it starts are filled by bots.
- All players play the same turn at once. The next turn starts when every seat has confirmed. A bot finishes the turn for any player who has not confirmed 12 hours after it started. That counts as confirming, so the server then rejects anything more from that player for that turn. The server keeps this deadline, and it must survive a restart.
- Anything that affects or could clash with another player is stored as an order and resolved together with everyone else's when the turn ends. Actions that affect only the player's own country may resolve at once. The order in which requests arrive must never decide a clash.
- Ending a turn is saved completely or not at all, happens exactly once per turn, and finishes by itself after a server restart. Test a crash during it and two last confirmations arriving together.
- Match speed is chosen per match. Keep speed-dependent numbers in data, not scattered through the code.
- Never lose match progress. Save every accepted action on the server before showing its result to the player.
- Any change to the saved-match format must include a migration and a test that loads a match saved in the old format.
- The game must support matches of several hundred turns. Keep an automated test that plays a full-length match with bots at every speed.

### Fairness

- The server decides every result. The app only sends requests and shows what the server returns.
- Do all random rolls on the server. Never send the app a random seed or a result that has not happened yet.
- Send each player only what that player is allowed to see. Hiding it on screen is not enough. Other players' current-turn actions and orders stay hidden from players and bots until the turn ends.
- Results are final. No undo, reload or restart may reverse an action once its result is known, and a confirmed turn cannot be reopened.
- Bots follow the same rules and see the same limited information as a player.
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
