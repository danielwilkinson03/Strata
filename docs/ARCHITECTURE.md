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

## The world
- `engine/src/mapgen.ts` builds the map; `engine/src/world` holds rivers, resources, raiders and towns.
- **Not every owner is a player.** Seats are 0 to 4, raiders are 100 and independent towns count up from 101. Check `isSeat(owner)` before using `state.players[owner]`, use `techsOf` for technologies, and `ownerLook` for names and colours on screen.
- Raiders choose their moves before any order is carried out and never read players' orders. Their weapons, and the towns', follow the calendar and not the players, so they reveal nothing about a hidden rival.
- A land wonder sits on a mountain tile, so nothing can stand on it.

## Who may play
- Google sign-in (through Firebase) proves who someone is. The server checks each token itself and stores only an account id and the name the player chose, never an email address.
- `PeopleObject` is the friends list. A stranger can only do one thing: join a match with its code, which puts them on the list.
- The owner is the account whose address is in the `OWNER_EMAIL` secret. Only the owner sees the list or removes people. A removed person is disconnected at once, and a bot plays their seats.

## Turn notifications
1. After each step, `MatchObject` works out who has something new: a turn to play, or the end of the match. It tells that player's `UserObject` and notes that it did. If the server stops in between, the match's alarm does it again.
2. `UserObject` keeps the player's phones and choices, and books its own alarm. When that rings it asks the match for the latest, so nobody is reminded about a turn they have confirmed.
3. `reminders.ts` decides whether to send, when to look again and what to say. It has no side effects, so change timings and wording there.
4. `push.ts` hands the message to Firebase, which delivers it to the phone. In the app, `online/alerts.ts` signs the phone up.

A notification shows on a locked phone and passes through Google, so it only says what everyone in the match knows: the turn, the time left and the players' names. Everyone hears about a new turn at the same moment.

Losing a phone's address or a player's choices is harmless: the app sends the address again each time it opens.

## Going live
Each merge to main runs `tools/online/setup.mjs` (finds or creates the server address and Google's app settings), builds the Android app with them, updates the server with `deploy.mjs`, and only then publishes the app. If a secret is missing, it says which, and the app is published without online play.

Both sides are built with `rules-version.mjs`, a code that changes whenever `packages/engine/src` or `packages/match/src` does. The server asks an app with a different code to update, because it could misread the match.

| GitHub secret | What for |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Updating the server |
| `FIREBASE_SERVICE_ACCOUNT` | Google sign-in settings, and sending notifications |
| `OWNER_EMAIL` | Who runs the group |
| `TEST_SIGNING_KEY` | Signing the Android app. Google sign-in only works in apps signed with it. |

## Practice matches
Practice runs `packages/match` on the phone, so the game can be tried without a server. This is the one exception to "the server decides every result". It is safe because nobody else is in the match. Never use it for a match between people.

## Saved matches
The whole match is one JSON text of about 170 KB with a `version`. See the note at the top of `engine/src/save.ts` before changing any saved field. The server also keeps the last five turns and every action, for repairs.

The save also keeps every country's score for each turn, for the graph at the end. `viewFor` sends it only once the match is over, because it covers countries a player may never have met.

## Notes kept on the phone
Text size, tips already read and the turn last seen are kept by `packages/app/src/ui/storage.ts`. Losing them must be harmless, so never put match progress there.

## Limits of the free plan
- Measured on Cloudflare on 2026-12-24 with a 150-turn match of five bots: ending a turn took up to 31 milliseconds of computing time and nothing was cut off, so the 10-millisecond limit in some of Cloudflare's pages does not apply to a match. The player waited 0.12 seconds for a typical new turn and 0.33 at worst. Run the "Measure turn time on Cloudflare" workflow again after a change that makes turns heavier.
- The free plan allows 100,000 requests and 100,000 saved rows a day, far above what one group of friends needs.
