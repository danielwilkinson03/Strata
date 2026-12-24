# Build plan

How the finished game is split up, what can be built at the same time, and what must wait. Tick a piece off in the same pull request that finishes it. How the code fits together is in `ARCHITECTURE.md`.

## Decisions this plan makes

Claude chose these, except where it says Daniel did. Daniel can change any of them.

| Question                                              | Choice                                                                                                                                                                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How long is a match?                                  | Blitz: 100 turns, one long sitting. Quick: 160, a weekend. Standard: 300, two to four weeks. Epic: 450, a month or more. Costs shrink or grow with the turn count, so every speed passes through every era. |
| Time limit per turn                                   | 12 hours, set by Daniel, then a bot finishes the turn. If no real player shows up for 3 turns in a row, the match pauses until someone returns.                                                             |
| Two players at peace want the same empty tile         | Chance decides, evenly. The other unit stops beside it.                                                                                                                                                     |
| Two enemies want the same tile, or try to swap places | They fight. If both survive, neither gets the tile.                                                                                                                                                         |
| Several units attack one target                       | All hits land together. The strongest surviving attacker moves in.                                                                                                                                          |
| Two archers shoot each other                          | Both shots land, even if both units are lost.                                                                                                                                                               |
| Two settlers claim the same area                      | Chance decides. The loser keeps the settler.                                                                                                                                                                |
| Declaring war                                         | It starts when the turn ends, so the other side always gets one full turn of warning.                                                                                                                       |
| Making peace                                          | Both sides must agree. An offer stays open for the next turn.                                                                                                                                               |
| How a match is won                                    | Conquest or the highest score at the last turn work now. Science, culture and diplomacy victories come with piece 11.                                                                                       |

## Done: the foundation

Rules engine, four speeds, bots, saved matches, server, first playable app, Android build and automatic checks.

## Wave 1: can all start now, side by side

Each piece mostly owns its own files, so they rarely collide.

| #   | Piece                  | What it delivers                                                                                                               | Mostly touches                                                        |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| 1   | Going online           | Google sign-in, an invited-friends list, automatic server deployment, create and join screens for online matches, reconnecting | `packages/server`, `packages/app/src/online`                          |
| 2   | History and technology | The full technology tree, more countries and leaders, era stories, with a source for every fact                                | `engine/src/content/techs.ts`, `civs.ts`, `eras.ts`                   |
| 3   | Cities and wonders     | Real landmarks as wonders, more buildings, specialists, buying with gold, happiness, trade routes                              | `content/buildings.ts`, new `content/wonders.ts`, `turn/economy.ts`   |
| 4   | Units and combat       | Upgrades, experience, sieges, air and naval combat, nuclear weapons, strategic resource needs, combat preview                  | `content/units.ts`, `combat.ts`, `turn/movement.ts`, `turn/ranged.ts` |
| 5   | The world              | Rivers, natural wonders, map types and sizes, better resource spread, barbarian camps and independent towns                    | `mapgen.ts`, `content/terrain.ts`                                     |
| 6   | Look of the map        | Terrain, city and unit art, movement and battle animation, turn replay                                                         | `packages/app/src/map`                                                |
| 7   | Screens and guidance   | City, technology, diplomacy, recap and score screens, in-game encyclopedia, tutorial, settings, accessibility                  | `packages/app/src/screens`                                            |
| 8   | Sound and music        | Original or freely licensed music by era, effects, volume settings, licence records                                            | new `packages/app/src/audio`, `docs/CREDITS.md`                       |

## Wave 2: each waits for the pieces named

| #   | Piece                             | What it delivers                                                                                   | Waits for                         |
| --- | --------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------- |
| 9   | Turn notifications                | "New turn" alerts, reminders that repeat until the player confirms, quiet hours                    | 1                                 |
| 10  | Government, culture and artifacts | Policies, great people, real artifacts and museums, beliefs                                        | 2, 3                              |
| 11  | Diplomacy and victory             | Treaties, alliances, trading, spies, and science, culture and diplomacy victories                  | 3, 10                             |
| 12  | Smarter bots                      | Difficulty levels, leader personalities, use of every new system                                   | 3, 4, 5; repeated after 10 and 11 |
| 13  | Backups                           | Encrypted copies kept away from the live server, a tested restore, health checks                   | 1                                 |
| 14  | iPhone                            | A build that runs in the iPhone simulator, plus a home-screen web version for friends with iPhones | 1, 6, 7                           |

## Wave 3: finishing

| #   | Piece         | What it delivers                                                                                             |
| --- | ------------- | ------------------------------------------------------------------------------------------------------------ |
| 15  | Balance       | Hundreds of bot matches at every speed, tuned so no country or start has an edge                             |
| 16  | Release check | Long matches on real phones, a security review, battery and speed checks, a permanently signed Android build |

## Rules for working side by side

- Any new field in a saved match needs a new save version, a migration and a fixture. If two pieces both add one, the second to merge renumbers its own.
- Add a new system as its own file and call it from `turn/index.ts`. Avoid growing shared files.
- Keep `npm run check` passing, including the full-length matches.
- The technology and era facts in the foundation are a placeholder spine without sources. Piece 2 must add them.

## Accounts needed

| For                                   | Account                 | Cost                                                       |
| ------------------------------------- | ----------------------- | ---------------------------------------------------------- |
| Pieces 1 and 13                       | Cloudflare, free plan   | Free, no card                                              |
| Pieces 1 and 9                        | Firebase, Spark plan    | Free, no card                                              |
| Installing on an iPhone through Apple | Apple Developer Program | Paid yearly. Needs Daniel's OK. The web version avoids it. |
