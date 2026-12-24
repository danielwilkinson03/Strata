# How Strata is built

## The pieces
| Folder | What it is |
|---|---|
| `packages/engine` | The rules, as plain TypeScript with no server or screen code. |
| `packages/match` | One match from lobby to final score: seats, saving, the 12-hour turn limit, moving to the next turn. |
| `packages/server` | A Cloudflare Worker. Checks sign-in and gives each match its own small database (a Durable Object). |
| `packages/app` | The phone app: React screens and a PixiJS map, wrapped by Capacitor for Android and iPhone. |
| `tools` | Bot simulations, automatic play-throughs with screenshots, save fixtures. |

One language and one set of rules everywhere means the server, the bots and the app's previews cannot disagree. Cloudflare was chosen because its free plan needs no card, does not go to sleep, and can restore a database to any moment in the last 30 days.

## How a turn works
1. The app sends one action at a time: `{ id, turn, action }`. `parseAction` rebuilds it from known parts, and `applyAction` checks it against what that player may do and see.
2. Every action only edits that player's own plan. Nothing is rolled or revealed until the turn ends, so there is no result to undo.
3. When the last player confirms, `nextStep` names what is left: each bot's plan, then the end of the turn. Each step is saved whole before the next. `nextStep` works this out from the saved match alone, so after a crash the server carries on where it stopped. An alarm is booked beforehand to make sure it does.
4. `resolveTurn` in `engine/src/turn/index.ts` lists what happens, in order. To add a system, add a file and call it there.
   How a city works (happiness, citizens, trade, prices) is in `engine/src/cities.ts`, and the server, bots and app all read it from there.
5. Each player is sent `viewFor(state, seat)` and nothing else.

## Rules that keep it fair
- `viewFor` starts from an empty object. Add a field only on purpose, and extend `fairness.test.ts` with it.
- Error messages may only depend on what the player can see.
- Randomness is passed in as `rng` and never stored. The server uses the secure kind. Ids are random because counters would reveal hidden activity.
- Where clashes need an order, shuffle with `rng`. Never use the order requests arrived in.
- Bots get a `View` and return actions, like a player's app.
- A finished wonder is announced to everyone, but its builder is named only to players who have met them. Nobody is told that a wonder is being built.
- A trade route shows its owner the partner city, and the partner sees only how many routes arrive. Changing a route is a plan, so neither side's view moves until the turn ends.
- Live connections stay silent unless that player's own view changed.
- Public to everyone: player names, countries, who is still in the match, and who has confirmed. The last is shown, because people need to know who they are waiting for. What they planned stays secret.

## Practice matches
Practice runs `packages/match` on the phone, so the game can be tried without a server. This is the one exception to "the server decides every result". It is safe because nobody else is in the match. Never use it for a match between people.

## Saved matches
The whole match is one JSON text of about 170 KB with a `version`. See the note at the top of `engine/src/save.ts` before changing any saved field. The server also keeps the last five turns and every action, for repairs.

The save also keeps every country's score for each turn, for the graph at the end. `viewFor` sends it only once the match is over, because it covers countries a player may never have met.

## Notes kept on the phone
Text size, tips already read and the turn last seen are kept by `packages/app/src/ui/storage.ts`. Losing them must be harmless, so never put match progress there.

## Known limits to check on the first deployment
- Cloudflare's pages disagree on how much computing time a free match gets (10 milliseconds or 30 seconds per request). A bot's turn takes about 5 to 30 milliseconds. Steps are saved one by one, so a cut-off step is retried, but measure it. `Room.advance(maxSteps)` can spread the steps out.
- The free plan allows 100,000 requests and 100,000 saved rows a day, far above what one group of friends needs.
