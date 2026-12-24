# Build plan

How the finished game is split up, what can be built at the same time, and what must wait. Tick a piece off in the same pull request that finishes it. How the code fits together is in `ARCHITECTURE.md`.

## Decisions this plan makes

Claude chose these, except where it says Daniel did. Daniel can change any of them.

| Question | Choice |
| --- | --- |
| How long is a match? | Blitz: 100 turns, one long sitting. Quick: 160, a weekend. Standard: 300, two to four weeks. Epic: 450, a month or more. Costs shrink or grow with the turn count, so every speed passes through every era. |
| Time limit per turn | 12 hours, set by Daniel, then a bot finishes the turn. If no real player shows up for 3 turns in a row, the match pauses until someone returns. |
| Two players at peace want the same empty tile | Chance decides, evenly. The other unit stops beside it. |
| Two enemies want the same tile, or try to swap places | They fight. If both survive, neither gets the tile. |
| Several units attack one target | All hits land together. The strongest surviving attacker moves in. |
| Two archers shoot each other | Both shots land, even if both units are lost. |
| Two settlers claim the same area | Chance decides. The loser keeps the settler. |
| Scarce resources | Each improved source supports 3 units. A country that loses one keeps its units, but they fight at three quarters strength. |
| Promotions and upgrades | Chosen during the turn, and they take effect as it ends, so rivals learn nothing early. |
| Cities under attack | A city with walls shoots at one enemy within 2 tiles each turn. With 3 enemy units at its gates it cannot repair itself. Nobody can work land an enemy stands on. |
| Aircraft | They strike from a city or carrier. Fighters on patrol and anti-air units meet them first, and a plane that is shot down drops nothing. |
| Nuclear weapons | All launch at once, even if their base is hit the same turn. They never harm a country at peace with whoever launched. Everyone hears who used one. |
| Declaring war | It starts when the turn ends, so the other side always gets one full turn of warning. |
| A player leaves a running match | A bot plays for them from that turn on, so nobody waits 12 hours for them. They can come back from the next turn. If everyone leaves, the match waits. |
| Who may play online | Anyone who joins a match with its code is added to the friends list. Only Daniel can see the list or remove someone. |
| Making peace | Both sides must agree. An offer stays open for the next turn. |
| Two countries finish the same wonder in one turn | Chance decides, evenly. Anyone who misses a wonder gets half the work back as gold. |
| Buying with gold | 3 gold for each missing point of production, paid at once and refunded if the player changes their mind before confirming. Wonders cannot be bought. |
| Happiness | Counted per city. Crowding, many cities and war lower it. Luxuries, buildings and wonders raise it. Unhappy cities work and grow more slowly, but never rebel. |
| Trade routes | One from each city, up to a limit for the country. They start and stop when a turn ends, and war ends them. |
| What map are matches on? | Five kinds (Continents, Pangaea, Islands, Inland sea, Earth) in three sizes, chosen with the match. |
| What do rivers do? | Better farms, one extra move to cross until Engineering, and attacks across them are 20% weaker. |
| What do raiders do? | They come from camps in unclaimed land, wreck farms and sack cities for gold, but never hold a city. They never take the settlers of a country with no city. |
| How are towns won over? | Gifts of gold, or clearing raider camps nearby. Standing 25 makes a friend, and the best friend with at least 60 is its one ally. A tie changes nothing. When a town falls, everyone who knew it hears the news. |
| More science than one discovery needs | The rest is kept for the next choice. If it is enough to finish other technologies, those are learned at once, so the fastest speed still reaches the last era. |
| What is culture for? | It widens borders, as before, and the same culture also buys policies for the whole country. The government sets how many policies work at once and has strengths of its own. |
| Changing government | Allowed at any time. The new one takes over when the turn ends, and its own strengths start a few turns later. Countries that have met see each other's government, never their policies or plans. |
| Beliefs | Practices found in many faiths, such as pilgrimage. The game never names or ranks real religions. Up to 4 per country, and rivals can hold the same ones. |
| Great people | 52 real people, each once per match. If two countries would get the same one, chance decides. They help at once or settle in a city for good. |
| Artifacts | 24 real ones lie buried, the same number near each start, and Workers dig them up. 12 more are the works of great artists. They pay only while on display, and go to whoever takes the city. |
| Tied final score | The country with more technologies wins, then chance. |
| How often are players reminded? | When a turn starts, then after 1, 3, 6, 9 and 11 hours, until they confirm. Each player can choose every hour or only the last hour instead, or none at all. |
| Do reminders pause overnight? | Yes, from 22:00 to 8:00 on the player's own clock, and one notification follows when that ends. Players can move or switch off these quiet hours, but not cover a whole 12-hour turn. |
| Reminders for a paused match | When it pauses, then after 1, 3 and 7 days, then no more. |
| How clever are bots? | Easy, Normal or Hard, chosen with the match. Harder bots only plan better: they get no extra gold, no discounts and no secrets. A bot finishing a turn for a person always plays carefully, at any level. |
| Do bots have characters? | Six manners, such as Conqueror or Trader, one for each leader. Everyone can look them up. They change what a bot prefers, not what it gets. |
| How a match is won | Conquest, or the highest score after the last turn. Science, culture and diplomacy can win it earlier, and each of those can be switched off when the match is made. If two countries win in the same turn, the higher score decides, then more technologies, then chance. |
| Science victory | Four space projects in order: a satellite, a Moon landing, an orbital station and a Mars expedition, which then flies for 12 turns at standard speed. It is lost if the city that launched it falls. Everyone hears about each project. |
| Culture victory | Wonders, treasures on display and settled artists make renown abroad from the Printing Press on. It wins once a country's renown in every other country has passed all the culture that country ever made, and only for a country that knows the Internet, so nobody wins this way halfway through. |
| Diplomatic victory | A World Council votes six times in the last fifth of the match. Each country has 2 votes, and 2 more for each allied town. More than 60% elects a leader, and being elected twice in a row wins. Votes are secret until the turn ends, then public. |
| Treaties | Open borders, shared research, alliance and peace. Ending one takes 5 turns' notice at standard speed, and every peace starts with a truce of 10 turns. An attack on one ally is a war with both. A country can have 2 allies and 2 research partners. |
| Trading | An offer made this turn is seen next turn, and carried out when that turn ends, completely or not at all. Gold in an open offer is set aside. Nobody can ask for something they have not seen, because the answer would give it away. |
| Spies | Up to 4, one for each of four technologies. A successful mission is noticed, but not who did it. About half of those that fail are caught, and then the other country learns who sent them. |

## Done: the foundation

Rules engine, four speeds, bots, saved matches, server, first playable app, Android build and automatic checks.

## Done: piece 1, going online

Google sign-in, a friends list, automatic server deployment, create, join and lobby screens, reconnecting, and leaving a match.

## Done: piece 2, history and technology

96 technologies, 20 countries with leaders, and a story for every technology, country and era, each with its source.

## Done: piece 3, cities and wonders

48 wonders, 78 buildings, specialists, happiness, trade routes, buying with gold and the city screen.

## Done: piece 9, turn notifications

A notification for each new turn, reminders until the player confirms, quiet hours, a test button, and tapping one opens its match. Works on Android and in the web version for iPhones. The iPhone app has its settings, and also needs an Apple push key.

## Done: piece 14, iPhone

An iPhone app that builds and plays in the simulator, and a web version for iPhone home screens with sign-in, notifications and play without a connection. Two steps wait for Daniel: putting the web version online (`PUBLISH_WEB` in `tools/online/setup.mjs`), and joining the paid Apple Developer Program if the group ever wants the app itself.

## Done: piece 10, government, culture and artifacts

14 governments, 31 policies, 10 beliefs, 52 great people and 36 treasures, each with its story and source, and the Culture screen.

## Done: piece 11, diplomacy and victory

Treaties, alliances, deals, spies and three more ways to win, with bots that use all of it and the screens under Rivals.

## Done: piece 15, balance

A tool that plays hundreds of bot matches at once (`npm run balance`), and the changes it led to: real choices between governments, wins that come late in the match, more even starts, and bots that finish the wars they begin.

## Done: piece 16, release check

A security review, whole online matches at every speed with the server cut off again and again, limits on graphics memory, and a finished Android build signed with one permanent key. How it runs and feels on a real phone is for Daniel to check.

## Wave 1: can all start now, side by side

Each piece mostly owns its own files, so they rarely collide.

| # | Piece | What it delivers | Mostly touches |
| --- | --- | --- | --- |
| 4 ✓ | Units and combat | Upgrades, experience, sieges, air and naval combat, nuclear weapons, strategic resource needs, combat preview | `content/units.ts`, `combat.ts`, `turn/movement.ts`, `turn/ranged.ts` |
| 5 ✓ | The world | Rivers, natural wonders, map types and sizes, better resource spread, barbarian camps and independent towns | `mapgen.ts`, `content/terrain.ts` |
| 6 ✓ | Look of the map | A 3D map with models made in Blender, movement and battle animation, turn replay. The remaining models are added in sets, following `art/README.md` | `packages/app/src/map`, `art` |
| 7 ✓ | Screens and guidance | Technology, diplomacy, recap and score screens, in-game encyclopedia, tutorial, settings, accessibility. | `packages/app/src/screens`, `guide`, `ui` |
| 8 ✓ | Sound and music | Original or freely licensed music by era, effects, volume settings, licence records | new `packages/app/src/audio`, `docs/CREDITS.md` |

## Wave 2: each waits for the pieces named

| # | Piece | What it delivers | Waits for |
| --- | --- | --- | --- |
| 10 ✓ | Government, culture and artifacts | Policies, great people, real artifacts and museums, beliefs | 2, 3 |
| 11 ✓ | Diplomacy and victory | Treaties, alliances, trading, spies, and science, culture and diplomacy victories | 3, 10 |
| 12 ✓ | Smarter bots | Difficulty levels, leader personalities, use of every new system | 3, 4, 5; repeated after 10 and 11 |
| 13 ✓ | Backups | Encrypted copies kept away from the live server, a tested restore, health checks | 1 |
| 14 ✓ | iPhone | A build that runs in the iPhone simulator, plus a home-screen web version for friends with iPhones, both with turn notifications | 1, 6, 7 |

## Wave 3: finishing

| # | Piece | What it delivers |
| --- | --- | --- |
| 15 ✓ | Balance | Hundreds of bot matches at every speed, tuned so no country or start has an edge |
| 16 ✓ | Release check | Long online matches, a security review, battery and speed checks, a permanently signed Android build |

## Rules for working side by side

- Any new field in a saved match needs a new save version, a migration and a fixture. If two pieces both add one, the second to merge renumbers its own.
- Add a new system as its own file and call it from `turn/index.ts`. Avoid growing shared files.
- Build new screens from `packages/app/src/ui` (`Sheet`, `Icon`, `useBack`), and size text in `rem` so the text-size setting works.
- The encyclopedia (`packages/app/src/guide/book.ts`) reads the content tables. A new kind of content, such as wonders, needs its own section there, and a new system needs a guide page and often a tip in `tips.ts`.
- Keep `npm run check` passing, including the full-length matches.
- Every fact shown to players needs a source beside it, as in `content/techs.ts`. Write only what the source says.

## Accounts needed

| For | Account | Cost |
| --- | --- | --- |
| Pieces 1 and 13 | Cloudflare, free plan | Free, no card |
| Pieces 1 and 9 | Firebase, Spark plan | Free, no card |
| Installing on an iPhone through Apple | Apple Developer Program | Paid yearly. Needs Daniel's OK. The web version avoids it. |
