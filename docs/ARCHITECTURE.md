# How Strata is built

## The pieces
| Folder | What it is |
|---|---|
| `packages/engine` | The rules, as plain TypeScript with no server or screen code. |
| `packages/match` | One match from lobby to final score: seats, saving, the 12-hour turn limit, moving to the next turn. |
| `packages/server` | A Cloudflare Worker. Checks sign-in and gives each match its own small database (a Durable Object). |
| `packages/app` | The phone app: React screens and a 3D map drawn with Three.js, wrapped by Capacitor for Android and iPhone. |
| `tools` | Bot simulations, automatic play-throughs with screenshots, save fixtures. |

One language and one set of rules everywhere means the server, the bots and the app's previews cannot disagree. Cloudflare was chosen because its free plan needs no card, does not go to sleep, and can restore a database to any moment in the last 30 days.

## How a turn works
1. The app sends one action at a time: `{ id, turn, action }`. `parseAction` rebuilds it from known parts, and `applyAction` checks it against what that player may do and see.
2. Most actions only edit that player's own plan. Nothing is rolled or revealed for them until the turn ends. Moves and new cities can happen at once: see "Moves that happen at once".
3. When the last player confirms, `nextStep` names what is left: each bot's plan, then the end of the turn. Each step is saved whole before the next. `nextStep` works this out from the saved match alone, so after a crash the server carries on where it stopped. An alarm is booked beforehand to make sure it does.
4. `resolveTurn` in `engine/src/turn/index.ts` lists what happens, in order. To add a system, add a file and call it there.
   How a city works (happiness, citizens, trade, prices) is in `engine/src/cities.ts`, and the server, bots and app all read it from there.
   How a country is run (government, policies, beliefs, great people, treasures) is in `engine/src/society.ts` in the same way, and `engine/src/turn/society.ts` changes it as the turn ends.
   Trust, reasons for war, promises, embargoes and public statements are in `engine/src/standing.ts`, and `turn/standing.ts` changes them as the turn ends.
   How beliefs win followers abroad is in `engine/src/sharing.ts`, and `turn/sharing.ts` changes it as the turn ends.
   Treaties, deals and spies are in `engine/src/diplomacy.ts`, and how close everyone is to winning in `engine/src/victory.ts`, in the same way. `turn/deals.ts`, `turn/spies.ts` and `turn/victory.ts` change them as the turn ends.
5. Each player is sent `viewFor(state, seat)` and nothing else.

## Moves that happen at once
- `turn/now.ts` decides what happens as soon as it is ordered. A move does, unless it is aimed at someone the player can see, or the unit belongs to the army of a country at war with another country or a town it has met. Founding a city always does. Raiders do not count as a war. The app asks `happensNow` in `map/reach.ts`, which must give the same answer: `packages/app/test/now.test.ts` compares them.
- It uses the same code as the end of the turn (`resolveMovement`, `foundCity`), with a list of who moves. Nobody attacks or captures that way. If someone unseen is in the way, the unit stops, and its player gets the news `blocked`.
- `Unit.went` says where a unit started and how much movement it has used, and `City.born` keeps the Settlers and the land as they were. `veil(state, seat)` uses them to build the match as another player may know it. `viewFor` and `applyAction` see everything through it, so neither a view nor an answer to a request tells what others did this turn. **Anything new that happens during a turn must be taken back there too.** `liftVeil` and `restMoves` clear it as the turn ends.
- A unit has one turn's movement, however many moves it is split into. With none left it can only be sent on a longer way, which goes on as later turns end. It does not heal or dig in on a turn it moved.
- Only the server's `Room` passes the randomness that allows this. Bots, and orders from saves before version 35, wait for the end of the turn as before. Bots always confirm last, so real players come first.
- Finds, camps, meeting the other side, roads and units that work alone are settled as the turn ends.

## Match nights and days away
Both live in `packages/match`: `night.ts` has the numbers and shapes, and `room.ts` applies them.

- `Room.arrange` fits a running match to who is here: it starts or ends a match night, lets bots cover everyone who left or has days away, and starts or stops the clock. Call it after any change to who takes part.
- `Room.catchUp` applies whatever became due since the last request: a proposal that lapsed, days away that began or ended, and a turn that ran out. `nextWake` books the alarm for the first of these.
- Starting a match night can only shorten the turn being played, and ending one leaves that turn as it is. So neither is a way to gain time.
- A match night ends by itself when someone here has not agreed to it, when fewer than two real players are left, after a restored backup, or when someone misses 3 turns in a row, because they may have fallen asleep. A proposal lapses after an hour.
- Days away belong to the player. `UserObject` keeps them, and the server passes them on to each match, which then acts on them by itself. Friends see until when a bot plays for someone, but never plans for later days.

## Lists and units that work alone
- `queue.ts` holds what a city makes next. `followList` runs after everything else in the economy, so a list starts its next item exactly when a player could have chosen it by hand.
- `Player.goal` is a technology to work towards. `study` in `turn/economy.ts` takes the cheapest step towards it each time something is learned.
- A unit marked `auto` gets its order from `bots/auto.ts` as a new turn begins, so its player sees the plan and can change it. It is worked out from that player's `View`, like a bot's, and any order from the player ends it. New work for Workers in `bots/settling.ts` reaches these units by itself.
- Bots use none of this: they choose again every turn.

## City districts
- `content/districts.ts` lists the districts. For each it says what it needs, what it gives, what each building in the city adds, and which neighbours make a place better. `districts.ts` works all of that out for one tile. The rules, the bots and the app ask the same functions, so the number on the map is the number the city gets.
- A finished district is `Tile.q`, and `Tile.qw` counts the turns until its ruins are repaired. `City.plots` holds the places a player has chosen but not built on yet. That is a plan, so only the owner's view contains it.
- `settlePlot` decides where a district goes when it is finished. It uses the chosen place if that is still allowed, and otherwise the best one left. If no tile is left, work waits.
- A city has room for one district, and one more for every four citizens. A city that shrinks keeps what it has.
- A district takes the tile's improvement and its farmland, and nobody works the tile. Enemies, raiders, pirates, disasters and nuclear weapons can wreck it. It then gives nothing until `turn/districts.ts` has repaired it. A captured city keeps its districts.
- To add a district: add it to `content/districts.ts`, make its three models in `art/blender/sets/districts.py`, and choose what gives it in `bots/cities.ts` a value.

## Companies
- `content/companies.ts` holds the sixteen companies, one for each luxury, and every number about them. `companies.ts` works out room, price, size, earnings and monopolies. The rules, the bots and the app ask the same functions.
- `GameState.companies` lists them all. `Plan.companies` is what a player wants to found, move or close this turn. Gold for a new one is set aside at once and given back if it cannot open.
- `turn/companies.ts` first takes the payment, along with everything else that costs gold. Then it carries out the plans and grows each company, after the fighting and before the economy, so earnings belong to the turn that just ended. Last of all, after peace deals have moved cities, companies whose city was lost go to another.
- Earnings go to the city that a company is run from, before that city's percentages.
- Only sources on a country's own land count. The world's supply counts every source on the map, used or not, so the share a player sees says nothing about what others do. It is only sent for luxuries the player has in use.

## How long a match takes
- Nothing ends a match but a winner (`checkEnding`). The one exception is a match in which every real player has fallen: bots wait for nobody, so once its expected turns are over the best score wins. `GameState.turnLimit` is how many turns to expect, from `SPEEDS`. The name is from when it was a limit, and stays because saved matches and older copies of the app use it.
- The calendar goes by it, so eras, rulers, fairs and crises come at a share of it. Whatever repeats, such as elections and votes in the World Council, goes on at the same pace after it (`firstFrom`). Years go on as well, and the last era never ends.
- Bots count on some turns still to come however late it is (`turnsAhead`), so they never play as if the match were about to stop.
- With the science victory on, bot matches end by themselves at about nine tenths of it. Without it nobody can tell (`foreseeable`), and the app says so.

## Small towns and governors
- A small town is a city whose `City.small` holds its job and the first turn that job brings anything. It makes nothing, has no list, jobs for citizens, new districts or trade route, and grows by itself. It counts as half a city for unhappiness. Work already done on something is kept for when it becomes a full city.
- `content/roles.ts` lists the jobs and `content/governors.ts` the governors, with all their numbers. `roles.ts` and `governors.ts` work out what they bring. The rules, the bots and the app ask the same functions.
- A town sends food or production to the nearest full city of its country (`marketOf`), straight away and from any distance. The rest of its production is sold for gold. So `economy.ts` works out the small towns first.
- The capital, a city with a wonder or a district, and one with more than 6 citizens or 3 buildings can't become a small town (`obstacles`). A country always keeps at least one full city: `keepSeat` turns one back if it lost all the others.
- What a player chooses is a plan (`plan.roles`, `plan.governors`). It is hidden from everyone else and carried out by `turn/towns.ts` when the turn ends. Others who can see a town see its job, because it shows on the map, but never see governors.
- A governor belongs to the country, not the city. If the city is lost, they come home with their experience. `served` counts turns in office, and rank follows from it.
- To add a job: add it to `content/roles.ts`, give it an icon in `ROLE_ICONS` and a workplace in `scenery.ts`. To add a governor: add it to `content/governors.ts`. The bots weigh both by what they bring.

## Cities that change sides
- The code calls it drift. `drift.ts` works out which foreign culture a city feels most (`tiesOf`), and `content/drift.ts` has the numbers. `City.drift` holds the country it looks to and how many steps it has come.
- `turn/drift.ts` moves it on as the turn ends, after peace is made and before anything counts cities. It takes a step only if the foreign culture is stronger and the city is unhappy, and goes back otherwise. `cedeCity` then hands the city over, as it does in a deal.
- The owner sees what draws the city, so `tiesOf` reads only the owner's own map and the culture totals that all who have met a country see. Never let it look at a city the owner doesn't know.
- The owner gets everything (`own.drift`). The country it looks to gets only how far it has come (`drawn`), and never how unhappy it is. Nobody else hears of it.
- A foreign pull also costs happiness (`parts.abroad`), and the mood decides whether the city leaves. So anything that makes cities happier also keeps them.

## National parks
- `Tile.pk` marks protected land. The park belongs to the city that owns the tile, so it needs no record of its own and goes with the city. `parks.ts` works out where one fits and what it brings, for the rules, the bots and the app alike, and `content/parks.ts` has the numbers.
- Opening one is a plan (`plan.parks`), hidden from others and paid for when the turn ends by `turn/parks.ts`. If the land or the gold is gone by then, nothing is spent.
- Anything new that builds on a tile must refuse one with `pk`, as `canImprove`, `canPave` and `fits` in `districts.ts` do. Whoever builds a road goes round one (`isRoadless`), but a road that was there first can still become a railway.
- A resource the player can't see yet must not give itself away, so land that hides one can still become a park.

## Power and climate
- `content/climate.ts` holds the numbers, `climate.ts` the sums, and `turn/climate.ts` what happens as a turn ends. `GameState.climate` is null in a match that began before this was added. Such a match has no power rules, no carbon tax, and none of the buildings marked `climate` in `content/buildings.ts`.
- **Power**: a country has one grid (`gridOf`). A building with `uses` gives `UNPOWERED` of its output without power, and more with each part of the need that is met. Clean power is used first, then oil, then coal, so nobody has to switch a power station off. A coal or oil station stands idle without a source of that fuel.
- **Carbon** comes from power stations, from factories short of power (they burn coal of their own) and from units that need coal or oil. All countries' carbon together sets `warmth`, and nature takes some of it back. Both are spread over the length of the match, so every speed warms alike.
- **The sea** rises a step at each of `SEA_STEPS`, some turns after everyone is warned, and falls again only once the world is `SEA_LAG` cooler. Which land floods depends only on the map (`lowAt`: flat land by how many sides have water), so there is no luck in it. `Tile.fl` marks flooded land. It gives 1 food, loses its improvement, and a district there rests. Cities, hills and roads stay dry, and Sea Walls keep a city's land dry.
- A warmer world has more disasters: `warms` in `content/disasters.ts`.
- Everyone sees the warmth, the sea and each met country's share of the carbon, all as the last turn ended. Countries not met are one group. A country's grid and carbon in numbers are only its own.
- Bots price power with `powerWorth` and Sea Walls with `wallWorth` in `bots/cities.ts`.
- To add a power station: give a building `power`, and `fuel` if it burns something. The rules, bots and encyclopedia follow.

## Feats and goals
- `Player.feats` is a country's own record. A feat is something the country did itself. What countries remember about each other are deeds, in `standing.ts`. Most feats are read from the match when needed, such as cities by the sea. Only what nothing else remembers, such as battles won, is counted in `tally`, from the news of the turn. `featCounter` in `feats.ts` answers "how far is this country?" for every feat.
- `content/feats.ts` names the feats and lists the one that gives a head start on each technology. A head start waits in `waiting` until the technology can be studied, because work already done on a technology opens it for study.
- `content/aims.ts` holds the goals. The code calls them aims, because `Player.goal` is the technology to work towards. Three are offered in each of four stages of the match. Reaching one adds an entry to `society.honours`, which `effectsOf` reads like a policy.
- `turn/feats.ts` settles all of it as the turn ends, after everything a feat could come from.
- To add a feat: name it in `content/feats.ts` and count it in `featCounter`. If only news tells of it, count it in `featIn` in `turn/feats.ts`.

## Golden and dark ages
- `Player.ages` is a country's record of great deeds and the fame they brought. The code calls them glories, to keep them apart from feats and from what countries remember of each other. `content/ages.ts` lists what counts, the focuses to choose from and how much fame an age takes.
- `turn/ages.ts` notes glories as the turn ends, from the news of the turn and from what the country has. Each one is kept with the thing it was about (`of`), so the same one never counts twice in a match. When the calendar reaches an era, the fame of the last one decides the new age.
- The age itself is `society.age`, and `effectsOf` reads its focuses like those of a policy. It is public to those who have met the country. Fame, great deeds and focuses are not.
- What an age takes is settled as the era begins, only from the country's own size, last age and last era's fame. Never compare it with rivals: the player could tell how a hidden country is doing.
- To add a great deed: name it in `content/ages.ts`, recognise it in `gloryIn`, or give it `steps` of a feat, and say it in `gloryText` in the app. Then check that golden ages still come in about a third of all cases and dark ages in about one in six, which `npm run balance` shows.

## Events from history
- Now and then something from real history asks a country for a decision. The app calls these events. The code calls them dilemmas, because `GameEvent` is the news.
- `content/dilemmas.ts` lists them: which eras and situations each one fits, what happens, the real story with its sources, and two or three answers. The last answer is always free and is what happens if nobody chooses. A later part comes back after a number of turns, and may be doubled by a feat done by then.
- `Player.fate` holds the open one, what is still to come and what was decided. What lasts for a while goes to `society.boons`, which `effectsOf` reads like a policy. `turn/dilemmas.ts` settles all of it as the turn ends, after feats and ages.
- The match from 4% to 90% is cut into `DILEMMAS_EACH` equal parts, and every country gets one in each. Chance decides only which of the fitting ones, and on which turn. What is happening right now, such as a war or an unhappy city, weighs more than what is always true. If nothing fits, it is tried again on the next turn.
- Sizes are shares of what is usual in the country's era (`AMOUNTS`), fixed when the dilemma comes. Everything an answer brings is shown before choosing, and nothing about it is random.
- Nobody else learns of any of it. Once the match is over, `view.pasts` shows what everyone decided.
- A bot that stands in for a player never answers. The free answer happens if the player stays away too long.
- To add one: add an entry with sources, whose `story` states only what they say. Give no answer a drawback without a matching gain, and keep the free one worth about half of the others. The encyclopedia page and the news follow by themselves.

## Crises
- A plague, or peoples on the move, comes at the end of some eras (`CRISIS_ERAS`). `content/crises.ts` holds the stories and every number, `crises.ts` the rules that only read a match, and `turn/crises.ts` what happens as a turn ends. `state.crises` is null in a match without them, and stays so in one that began before there were any.
- The dates follow from the calendar alone (`crisisDates`), and each country's share only from the number of its cities. Chance picks the kind, the cities and the places.
- `City.ill` stays until the crisis is over, so that nobody falls ill twice. Everyone who sees a city sees that it is ill or closed, but only its owner for how long. The wish to close the gates (`shut`) is a plan. They follow (`closed`) after the plague has spread that turn, so a city always takes one more turn's risk.
- Peoples on the move are units of the raiders with a `folk` part. `atWar` would call them enemies, so `world/truces.ts` always says no, and raiders, camps and capture leave them alone. Offers of a home are a plan. The nearest city wins, and chance decides between equals.
- `Crisis.tally` counts what each country has to deal with and how it goes. Nobody hears of another country's. When a city, or a people, becomes someone else's concern, it moves to their count, and `leaveCrisis` does so for a player who takes over a town.
- The reward is a boon, like those of events from history.
- To add a kind: add it to `CRISES` and `RELIEF`, give it a branch in `begin`, `resolveCrises` and `settle`, teach `bots/crises.ts`, and show it in `Crises.tsx`. The encyclopedia follows by itself.

## The story, medals and hall of fame
- `GameState.story` remembers the whole match for the film at its end: which land and cities changed on each turn, and the great moments. `recordStory` in `story.ts` writes it last of all as a turn ends, and never decides anything. To add a moment, add it to `momentIn` there, then give it words in the app's `story/words.ts` and a weight in `story/board.ts`.
- A match from before save version 20 starts its story late. `isWhole` tells, and medals that need the whole story are then not given.
- The story covers the whole world, so `viewFor` sends it, the land and the medals only once the match is over.
- The film is planned in `story/board.ts` from the story alone: up to a minute, with about 20 stops. `story/draw.ts` can draw any moment by itself, on screen or as a picture. It uses a flat canvas and not the 3D map, so it works on every phone.
- `content/medals.ts` names the medals and what is too little for one, and `medals.ts` measures them. They only read a finished match.
- `FameObject` on the server keeps one result for each finished match. A match reports its own, and opening the hall asks the player's matches for any that are missing. So it needs no backup and also covers matches from before it existed. Who had left is noted when a match ends (`end` in the match's own notes), so leaving or coming back later changes no result. `hallFor` in `packages/match/src/fame.ts` turns the results into what a friend sees, without accounts or match codes.
- Pictures are saved in `story/save.ts`: on Android into the folder Pictures/Strata, which needs no permission on Android 11 and newer, on an iPhone through the share menu, and in a browser as downloads.

## World's Fairs and Olympic Games
- `content/fairs.ts` holds the five events, their dates as shares of the match, prizes and numbers. `fairs.ts` answers what they take and when, and `turn/fairs.ts` adds up work, hands out medals and begins the next one.
- `Player.giving` is the part of production a country gives. `cityReport` takes it off, so cities, the app and bots all count with what is left. It goes back to nothing when an event ends.
- What silver and bronze take depends on what a country's own cities could make when the event began, as if nobody had been taken off the land, so size decides only the gold.
- Medals are kept in `society.medals`. They are not the medals of a finished match in `medals.ts`. `effectsOf` reads them until their celebrations end, and the score and `votesOf` for good.

## Rules that keep it fair
- `viewFor` starts from an empty object. Add a field only on purpose, and extend `fairness.test.ts` with it.
- Error messages may only depend on what the player can see.
- Randomness is passed in as `rng` and never stored. The server uses the secure kind. Ids are random because counters would reveal hidden activity.
- Where clashes need an order, shuffle with `rng`. Never use the order requests arrived in, except for moves that happen at once.
- `strength.ts` works out every fight. The server uses it to settle fights and the app to preview them, so change strength rules only there.
- Who else sees trenches: only once they are finished. While soldiers dig, rivals learn nothing (`dug` in `viewFor`).
- Units can be hidden even on a tile in sight (submarines). Ask `seesUnit`, never only `visibleTo`.
- Bots get a `View` and return actions, like a player's app. See "Bots" below.
- Those who have met a country hear of its companies, their size and its monopolies. The city, the earnings and the number of sources stay its own.
- What a country does with its treasures, policies and great people must not show in anything a rival can see before the turn ends. That is why the score counts treasures in storage too.
- Places to dig are shown only on explored land, only after the Scientific Method, and never say what lies there. One that was dug up out of sight still shows until it is seen again.
- Which age a country is in is known to those who have met it, and its fame to nobody else.
- What history asks of a country, what it answers and what is still to come is sent only to that country before the match is over. Rivals see at most a total move after the turn has ended, such as all the culture a country ever made. Its gold is set aside at once, which a rival cannot see either.
- Feats, head starts and goals are sent only to the country they belong to. Rivals see goals only as part of its score.
- A finished wonder is announced to everyone, but its builder is named only to players who have met them. Nobody is told that a wonder is being built.
- A trade route shows its owner the partner city, and the partner sees only how many routes arrive. Changing a route is a plan, so neither side's view moves until the turn ends.
- A road is part of the land: whoever sees the tile sees the road, and otherwise remembers it as it last was. Whether a trade route follows a road all the way, and so earns more, goes by the roads its owner knows of. Going by the real ones would reveal a road, or a gap in one, out of sight.
- Offers, votes, spy orders and notices to end a treaty are plans, so the other side learns of them only when the turn ends. A deal is carried out whole or not at all, before anything else that turn can spend the gold.
- A deal that ends a war waits until that turn's fighting is over. Its gold is held back from the start of the turn and returned if the deal falls through.
- What a country did is remembered in `deeds`. Only those who have met both sides hear of it, and trust is worked out for each viewer from what that viewer knows. Record a deed only as a turn ends.
- Whose beliefs people follow (`City.followers`) is told in full only to the city’s ruler. Another country learns only how many follow its own, because its believers write home. A ruler who has not met the country sees no name.
- False reports are recorded in `deeds` against the country they are about, under a name that says it is only a rumour. The game itself never states a lie: its owner is told that someone planted it.
- Refusing an offer must not reveal what a rival owns. A player can only ask for a resource they have seen, and never for a treasure. If the other side cannot deliver, they simply cannot accept.
- Anyone who has met a country can see its space projects, its council votes, and which of the countries they also know are its allies or enemies. What a spy does stays unknown to its victim unless the spy is caught.
- World Council votes and signing up for a coalition are plans like any other: nobody hears of them before the turn ends. A coalition is only shown to those who have met everyone it is about, and members they have not met are counted without a name. What a rule costs depends on the calendar and the player's own country, never on what others have.
- Work given to a fair or Games shows to those who have met the country, as the last turn left it. The part of production it gives now is a plan. Until an event ends, a player is told that strangers may be taking part but not whether they do, and afterwards only which medals they won.
- Deals are settled before the council votes, so a vote promised on the last turn still counts. The rules are in `laws.ts` and `coalitions.ts`, and what happens at the end of a turn in the files of the same names in `turn/`.
- Live connections stay silent unless that player's own view changed.
- Public to everyone: player names, countries, who is still in the match, and who has confirmed. The last is shown, because people need to know who they are waiting for. What they planned stays secret.

## The world
- `engine/src/mapgen.ts` builds the map; `engine/src/world` holds rivers, resources, raiders and towns.
- **Not every owner is a player.** Seats are 0 to 4, raiders are 100 and independent towns count up from 101. Check `isSeat(owner)` before using `state.players[owner]`, use `techsOf` for technologies, and `ownerLook` for names and colours on screen.
- `world/places.ts` works out which rivers, ranges and deserts have names, and who found them first. Real places on the Earth map keep their own. A name tells who gave it, so a player who has not met the finder gets the place without its name. A new name is a plan until the turn ends.
- Raiders belong to a camp. `world/bargains.ts` lets a country pay a camp to spare it or to bother a rival. `atWar` only knows owners, and all raiders share one, so anything that lets units fight must also ask `world/truces.ts`. A refusal never says why, because that would give away someone else's bargain.
- `world/pirates.ts` moves the ships of camps by the sea. `turn/hire.ts` handles soldiers for rent, which are ordinary units with an `until` turn. All of it is a plan until the turn ends.
- `world/finds.ts` places the abandoned settlements: the same three around every start, and a few halfway between two countries. What one holds is never sent before it is searched, and a chart from one shows the land only, not what people have done there.
- `world/asks.ts` holds what towns ask for. A town picks from the land around it and the calendar, never from what a country owns, and each player is told only whether they did it themselves. Luxuries on loan are `flows` whose receiver is a town, so check `isSeat(flow.to)` before treating one as a deal between countries. To add a kind of request, add it to `Wish`, `wishes` and `fulfilled`, to `wishText` in the app, and to `bots/towns.ts`.
- `world/leads.ts` lets a real player whose country has fallen take over a town. The town then stops being one: its city, land and units go to the player’s seat, `Player.leads` remembers which town it was, and every rule for countries applies. So a new system needs little extra for it: ask `inRace`, not `alive`, about anything to do with winning, and count `ledFriends` wherever allied towns count. They join an open fair and the current era afresh, measured by the town. Events from history that the old country left open, and what was still to come of them, are gone.
- `takesTurn` says whether the match waits for a seat: everyone with a country, and once, someone who has just lost theirs (`choosing`). Someone who only watches counts as confirmed and can do nothing but choose a town, which is settled as the turn ends like any plan.
- What an allied town gives (`TOWNS[id].ally`) goes through `effectsOf` like a policy. Pass `allyEffects` wherever a country's effects are added up.
- Raiders choose their moves before any order is carried out and never read players' orders. Their weapons, and the towns', follow the calendar and not the players, so they reveal nothing about a hidden rival.
- `turn/disasters.ts` lets nature strike. `brewDisasters` picks the next disaster at the very end of a turn, so everyone gets the warning with the new turn, and `strikeDisasters` carries it out after all movement. Never let the choice of kind or place depend on who owns the land. Kinds, harm and pace are in `content/disasters.ts`, and `world/volcanoes.ts` turns a few mountains into volcanoes. `state.disasters` is null in a match without them.
- A player hears only of disasters on tiles they can see, only about those tiles, and only of their own losses.
- Movement is counted in parts, 10 to a move, so that roads can cost less than one. Ask `stepCost` in `rules.ts` for the price of any step: rules, bots and the app all use it. A road helps only if both tiles have one, and never on the land of an enemy.
- `engine/src/tactics.ts` holds flanking and holding the line. The rules use every soldier, while the app and bots only use those they can see, so a hidden enemy can stop a march that looked free. The person learns that as the turn ends, never before.
- `engine/src/generals.ts` says whom a general helps and how fast an army marches. `turn/generals.ts` turns a general's order into ordinary orders for the army, using only what its player can see. Their orders are marked `march`, which only the server can set: it makes them walk at one speed and let each other pass.
- A general stands on a tile beside a soldier and a civilian (`slotOf`), and has no weapons. Anything that would capture or kill one calls `rout` instead, except nuclear weapons.
- `turn/trenches.ts` counts how long soldiers have dug in, after all movement of the turn. A fort is an improvement like a farm, but it may also stand on nobody's land.
- Roads are a number on the tile (`rd`), and `engine/src/roads.ts` works out which cities they join. Numbers about them are in `content/roads.ts`.
- A land wonder sits on a mountain tile, so nothing can stand on it.

## Drawing the map
Everything is in `packages/app/src/map`, and works only from the view the player was sent.

- `land.ts`: the graphics chip paints pictures of the world (height, soil, sight) from the tiles, and again only where tiles changed. Each frame drapes a grid over them. The ground already reads 14 of the 16 pictures a phone allows at once, so put new facts about tiles into spare room in an old one.
- `glsl.ts` draws roads and railways straight onto the ground, so they cost no triangles. `roads.ts` says which sides of a tile they leave by, and `scenery.ts` clears trees out of their way and puts bridges over rivers.
- `models.ts`: loads the Blender models, and draws all copies of one at once. Any `.glb` in `models` is found by itself. `scenery.ts` decides what stands on a tile or in a city, and `formation.ts` how a unit stands and which dress a country's soldiers wear. Late in a match there are more models than a phone can hold, so past 500 MB of graphics memory those off screen the longest are let go, and load again when needed.
- `playback.ts`: compares the last view with the new one and works out what to show. The phone keeps both for "Watch again", so it never holds more than the player was sent.
- `nature.ts`: smoke over volcanoes, the moment a disaster strikes, and the water and ash it leaves. Drought and rich soil come from the tiles, and water and ash from the player's own news. `land.ts` paints all four into one picture (`uWoes`).
- `MapView.ts`: the camera, light, playback, and the flags and names drawn on top. When frames come too slowly it lowers the sharpness by itself, and after that the number of trees. It draws 30 frames a second when nothing but idle figures move, and stops after 25 seconds without a touch.
- `art/`: the signs drawn over the map. `emblems.ts` has one bold symbol for each unit and `resources.ts` one picture for each resource, both on a square of 48 by 48. They are seen about 20 points across, so shapes must tell them apart, not details. `ui/MapSign.tsx` shows the same signs in panels and the encyclopedia. To see all of them, run `npm run dev:app` and open `/icons.html`. A new resource needs a picture, or the types fail. A new unit needs a symbol, or a test fails, unless it replaces another unit and can share its symbol.
- `sky.ts`: the hour, the season and the drift of the clouds, worked out only from the turn, the calendar and how long the map has been open. `weather.ts` draws the clouds, rain and snow in two draws, and `SKY` in `glsl.ts` lets the land, sea and models take their light and seasons. All of it is for looks: rules never read it. It stands still at noon when movement is switched off, and is left out one part at a time on slow phones.
- `film.ts`: the film of a finished wonder as a function of time: the camera's circle, how much stands and the hour. `MapView.ts` draws it over the same land, and models named `wonders/` and `film/` can be drawn half built. `screens/game/WonderFilm.tsx` adds the story and keeps the music in time. It only ever films the player's own city.

## Music
Each country's tune and chords are in `tools/audio/countries.ts`, with the instruments and drums that suit it. `themes.ts` beside it plays every tune in four ways, from one player to a full orchestra with a choir, and saves them as `egypt-1` to `egypt-4`. In the app, `audio/themes.ts` says which eras use which version, and `audio/tracks.ts` what may play: the player's own tune, the music of the era, and in peace the tunes of countries they have met. All play in the version of the player's own era, so music never gives away how far a rival is. When a version changes, the new one plays first.

## Vibration
`packages/app/src/touch.ts` lists every pattern. It follows the sounds in `audio/cues.ts`, the blows the map shows (`onBeat`) and touches, so it knows no more than the screen. Android and browsers vibrate through the web's own `navigator.vibrate`. The iPhone app uses the `@capacitor/haptics` plugin, which also brings Android the permission it needs.

### Map views and marks
- `lenses.ts` works out what each map view colours, from the player's own view alone. The shader `LENS` in `glsl.ts` greys out the rest and tints the ground and what stands on it. To add a view, add it there and to `VIEWS` in `screens/game/MapViews.tsx`. Every colour needs a name in its key.
- "City places" asks the same question as the bots' settlers (`siteValues`). "Danger" takes enemies to know what the player knows, because their technologies are secret.
- Marks are in `engine/src/pins.ts`, and saved with the match. No rule and no bot may read them. A mark is a message and not a move, so the allies it is meant for see it at once, like chat. It holds only what its author typed, may lie on land they have never seen, and says nothing about that land.
- An ally stops seeing a mark when the alliance ends, and nobody is told whom else it was shown to. The app hides the marks of a player who is muted in the chat.

## Bots
- `engine/src/bots/index.ts` lists what a bot thinks about, in order. Each part is a file with a function that reads the `Mind` (what the bot knows and has decided this turn) and adds actions. To teach bots a new system, add a file and call it there.
- `skill.ts` holds the difficulty levels and `leaders.ts` the leaders' manners. Never give a level anything but better judgement.
- Bots remember nothing between turns. Whatever they need is in the `View`, including the last turns of news.
- Units of one country cannot trade places, so two that want each other's tile block one another every turn. `sneak` in `bots/mind.ts` sends them around. Settlers have no memory of where they were going, so `haste` in `bots/skill.ts` makes them prefer land close by: too little, and they turn around whenever they see something new.
- A bot never looks at whether a rival is a person. `bots.test.ts` checks that, and that nothing out of sight changes its plan.
- `bots/generals.ts` comes after every soldier has orders, and puts each general where most of them will stand.
- `bots/forts.ts` picks the pass or border tile a fort should guard, and `bots/army.ts` sends a garrison and moves soldiers round an enemy's side.
- Bots lower the health of targets in their own copy of the view as they plan shots, so the rest pick someone else.

### The advisor
- `adviseFor` in `bots/advisor.ts` is a bot that explains itself instead of acting. It gets the player's `View` and nothing else, runs in the app and sends nothing, so it cannot give anything away. Following its advice is an ordinary action that the server checks.
- It weighs things with the same code as the bots: `assess` (what the country needs), `rankProjects` (buildings, districts and wonders) and `rankResearch`. To give a new building or technology effect a reason, name it in `Use` in `bots/cities.ts` or `TechUse` in `bots/research.ts`. The words are in `packages/app/src/guide/advice.ts`, and the types check that none is missing.
- New systems that can hurt a player deserve a `Danger`: add it in `lookOut`, with its words in `warningText` and where a tap leads in `whereTo` (`Advisor.tsx`).

## Country strengths
- Each country has an ability, a unit and a building of its own. Abilities are in `content/strengths.ts`: mostly the same `Effects` that governments and policies use, so `effectsOf` adds them up and nothing else has to know about countries.
- An own unit or building is an ordinary entry in `content/units.ts` or `content/buildings.ts` with `civ` and `replaces`. It must keep the cost, technology, role, upgrade and needs of what it replaces, which a test checks, because work already done on one counts for the other.
- `unitFor` and `buildingFor` give what a country makes. `hasBuilding` also counts a country's own version, so use it instead of looking for an id in a city's list.
- A captured city's own building becomes the ordinary one (`plainBuilding`). Units keep what they are.
- Nothing about strengths is saved. Matches that began without them get them, and work under way changes over when the match is loaded (`adoptOwn`).
- An own unit looks like the one it replaces until it has a model called `units/<its id>`.

## Rulers
- `content/rulers.ts` holds five real rulers for each country. The first two can begin a match, and the others follow. Each has one of the `GIFTS`, which works like any other `Effects` and grows with the quarter of the match, and a manner for when a bot plays them. The rulers of one country all have different gifts, which a test checks.
- `rulers.ts` says when successions happen and who is next in line. They come after each quarter of the match, for everyone at once. `turn/rulers.ts` carries them out as the last step of a turn, so a new gift counts from the next turn on.
- `society.reigns` keeps everyone who has led the country, and `society.heir` the player's choice. Only the present reign is public. The choice never leaves the server until the turn ends.
- A bot goes by the name of its ruler, so its name changes with it. Use the seat, never the name, to tell countries apart.
- To add a ruler, add an entry with sources. To have more or fewer in a match, change `REIGNS`, the lists in `GIFTS`, and check that every country has one ruler more than that.

### Portraits
- `packages/app/src/portraits` paints every ruler as a picture made of shapes (SVG), on the phone, in a few milliseconds. There are no picture files. `looks.ts` lists what each ruler looks like, put together from `face.ts`, `hair.ts`, `hats.ts`, `clothes.ts` and `scenes.ts`. `lines.ts` holds what they say.
- `mood.ts` picks the face and the line from what the player already sees in their `View`. It must never use anything else, or a face would give a secret away. Nothing about portraits is saved or sent.
- A ruler steps forward (`Audience.tsx`) when a turn brought a first meeting, a war or a peace. At most three do so in one turn.
- A new ruler needs a look and four lines, or the types and tests fail. To see all of them, run `npm run dev:app` and open `/portraits.html`.

## Match rules
- `content/matchrules.ts` holds what whoever makes a match can change: the era it starts in, nuclear weapons, more raiders, a shuffled tree, true starting places and realistic power. The server checks them with `parseRules`. They are saved with the match and never change in it. `DEFAULT_RULES` must keep giving the same matches as before there was a choice, down to the random numbers.
- A match that starts in a later era begins on a later turn (`firstTurn`), so everything that follows the calendar needs no special case. Never write `turn === 1` or count from turn 1: use `turnsPlayed`. What everyone starts with is in `LATE_STARTS`.
- What a technology needs comes from `needsOf(tech, state.tree)`, never from `techDef(tech).needs`. The tree is null unless it was shuffled.
- `world/homes.ts` puts countries in their real places, from the coordinates in `content/homes.ts`.
- `content/power.ts` says how strong each country is in each era and what that gives. `shiftPower` in `turn/rulers.ts` moves everyone to a new level when a new era begins. A new country needs an entry in both files. A town led by a player has no level.
- `npm run rules-check` chooses all of them in the app and plays on.

## Balance
`npm run balance` plays many bot matches side by side and lists who won, by seat, country, rulers, their manners and what they are good at and kind of start, and which governments and policies were used. Chance alone gives everyone 20%. `z` says how surprising a number is: up to about 2.5 is normal luck. Match rules can be added at the end, such as `era=3,homes,power`. One change needs a few hundred matches to judge, and scores show a difference sooner than wins do.

- A country that wins too often has either strengths that are too good (see "Country strengths") or, as a bot, rulers whose manner plays too well (`bots/leaders.ts`). The report shows both.
- Percentages in a city are added together before they count, so 15% more is worth far less to a city that already has 150%. Use `percentOf` in `bots/cities.ts` when a bot prices one, or it will overrate them.
- One change needs more matches than fit in one run. `BALANCE_LOG=file npm run balance -- ...` adds each match to a file as it ends, and `npm run balance -- read file [file ...]` adds up such files. Use other match numbers for the proof than for finding the numbers.
- Aim for matches between Hard bots that usually end after 85 to 92% of the turns their speed says to expect. The World Council first votes at 80%, so ending sooner leaves out the diplomatic victory. More expensive research alone hardly helps, because science grows faster than its price: the later eras and the space projects have to cost more too.
- The report also shows when the sea first rose (`CARBON_PER_DEGREE` in `content/climate.ts`), how many medals there were (4 to 12 is the aim) and which districts were built.
- How fast the eras pass: `TECH_COST_BY_ERA` in `content/techs.ts` and `research` in `content/speeds.ts`. How soon matches are won: `content/renown.ts`, and `RENOWN_BOOSTS`, `RENOWN_WIN_TECH` and `councilTurn` in `victory.ts`.
- Every technology costs more than it would without head starts, so that a match lasts as long. After changing `HEAD_START` or `TASKS`, compare the turn on which matches usually end.
- A feat should be done in time for about half the technologies. Counts are for Standard, and `feats` in `content/speeds.ts` scales them.
- `mapgen.ts` compares starts by their land, the room around them and the distance to the nearest rival, and keeps the most even set.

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

## Home screen widget
The widget shows whose turn it is in each match and the time left. The phone draws it while the app is closed, so it is written in the phone's own language: `TurnWidget` and `WidgetJob` for Android, `ios/App/StrataWidget` for the iPhone app. The web version has none.

- `server/src/widget.ts` decides what it shows and in which words. Installed apps read its answer without knowing the rules, so only ever add to it. It is the one request that works for an app with other rules.
- A signed-in app fetches a key for its phone (`POST /api/widget`) and hands it to the widget. The key can only read that list. The server keeps a hash of it, for at most 10 phones a player. Signing out empties the widget and cancels the key. Losing a key is harmless: the app fetches another.
- The clock runs by itself. The widget asks again when a notification arrives (Android only), when the player leaves the app, when a turn runs out, and every half hour. So with notifications off, or on an iPhone, a turn that ended early can show up to half an hour late, or later if the phone is saving power.
- On Android, `npm run widget-check` tries it on a virtual phone, and `WidgetGallery` (test builds only) shows every size. For the iPhone app, `tools/iphone/picture` draws them.

## Chat
`match/src/chat.ts` holds what a message is and what counts as a valid request, for the server and the app. `server/src/chat.ts` keeps the messages, and `app/src/chat` shows them.

- Messages live in the match's own database, in tables of their own. They are not part of the saved match: bots never see them, no turn depends on them, and a fault here cannot harm a match. So writing is allowed after confirming.
- The server decides who may read each message, and tells only them. Someone else's private message looks exactly like one that does not exist. Never send a player a count or a number that others' private messages would change.
- A message holds only what its author typed. Never add match data to one.
- Players can react to news that others heard too. `topicOf` names such news with only what everyone who heard it knows, and the server passes a reaction on only to players who have that news themselves.
- Muting is private: the other player is not told. What a muted player writes still arrives, and the app hides it, so that unmuting brings it back.
- Deleting erases the text for everyone, and leaves a mark that something was there.
- The backups leave messages out. A match that had to be put back from one starts with an empty chat. Cloudflare's own 30 days of history does hold them.
- Notifications: `MatchObject` tells the player's `UserObject`, which waits 15 seconds in case they are reading along, then asks whether anything is unread. It never says who wrote or whether it was private. It sends no more than one in 30 minutes until the player has read something.
- Limits: 500 characters a message, and 60 changes a minute and 2,000 a day for each player in a match.

## Going live
Each merge to main runs all checks. If it brings a new version, `build.yml` also releases it: `tools/online/setup.mjs` finds or creates the server address and Google's app settings, the Android app is built with them, `deploy.mjs` updates the server, and only then the app is published. If a secret is missing, it says which, and the app is published without online play.

The iPhone app has a workflow of its own, `iphone.yml`, which builds it and plays it in Apple's simulator once a day. A release also puts the web version online with `web.mjs`, and `web-live-check.mjs` then opens it at its real address. `PUBLISH_WEB` in `setup.mjs` stops new versions from going out.

Both sides are built with `rules-version.mjs`, a code that changes whenever `packages/engine/src` or `packages/match/src` does. The server asks an app with a different code to update, because it could misread the match.

### Releasing a new version
Friends have to download 165 MB for each new version, and an online match waits for them until they do. So merging and releasing are two steps.

1. In a pull request, raise `version` in `packages/app/package.json`: the last number for repairs, the middle one for new things, the first for something very big. Add a part with that number at the top of `CHANGELOG.md`. "Full check before a release" then runs every play-through and the long online matches.
2. Merge it. `build.yml` sees that this version has no release yet. It updates the server and the web version, and creates the GitHub release with the app and the text from the changelog. If a step fails, run the failed jobs again. Nothing is released twice.

What makes it an update and not a new app:
- **Same app id and key, higher number.** Android goes by the build's number, which grows with every run of `build.yml`. Never rename or replace that workflow file, or the number starts again and Android refuses the update.
- **`update-check`** installs each new app over the newest released one on a virtual phone, before anything is released, and checks that the practice match, a setting and the app's own files survive.
- **Saved matches** of every older format can be opened. See "Saved matches".
- **Two links always lead to the newest version**: `releases/latest/download/Strata.apk`, and the one of the `test-build` release, which apps from before 1.1.0 and old invitations use. Never delete that release.

When the main menu opens, the app looks up the newest release on GitHub, and the web version its own `version.json`. If theirs is older, they offer the new one. So nobody hears of a version before they can get it. The web version also updates itself when it is opened.

| GitHub secret | What for |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Updating the server |
| `FIREBASE_SERVICE_ACCOUNT` | Google sign-in settings, sending notifications, and filing backups |
| `OWNER_EMAIL` | Who runs the group |
| `TEST_SIGNING_KEY` | Signing the Android app, for good: it is valid until 2065. The name is from when it was only for test builds. Never replace it. Android would refuse to install the new app over the old one, and removing the old one deletes the practice match on that phone. Google sign-in only works in apps signed with it. The key that locks the backups is also made from it. |

## iPhone
There are two ways onto an iPhone, both made from the same code as the Android app.

**The web version** is the app as a web page, which a player adds to their home screen. It is free.
- `src/web` holds what differs in a browser. `public/sw.js` runs beside the page: it keeps the files so the game opens without a connection, and shows notifications. It must show something for every message, or the iPhone withdraws the permission. iPhones only allow notifications from a page on the home screen, from iOS 16.4.
- Google sign-in leaves for Google's page and comes back. On an iPhone that only works if the game shares an address with Firebase's sign-in helper, so the page lives on Firebase Hosting, at the project's own address, and not on Cloudflare.
- `tools/online/web.mjs` publishes it and sets which code and servers the page may use. `npm run web-check` plays under those same rules, so a new outside address must be added there.

**The iPhone app** is in `packages/app/ios`. It runs in the simulator now. Putting it on a real phone needs the paid Apple Developer Program. After joining:
1. Create a push key in the Apple account and upload it to Firebase, under Cloud Messaging. Without it, everything but notifications works.
2. Add the team's signing certificate as a GitHub secret and a job that signs the app and sends it to TestFlight.
3. Register the app group `group.io.github.danielwilkinson03.strata`, through which the app hands the widget its key, for both the app and `io.github.danielwilkinson03.strata.widget`.

Google's settings file and the address Google hands the player back to are added by `iphone.yml` while building, because they belong to the Firebase project and not to this repository.

## Practice matches
Practice runs `packages/match` on the phone, so the game can be tried without a server. This is the one exception to "the server decides every result". It is safe because nobody else is in the match. Never use it for a match between people.

## Saved matches
The whole match is one JSON text of about 170 KB, and at most about 600 KB, with a `version`. See the note at the top of `engine/src/save.ts` before changing any saved field. The server also keeps the last five turns and every action, for repairs.

The save also keeps every country's score for each turn, for the graph at the end, and the story of the match. `viewFor` sends them only once the match is over, because they cover countries a player may never have met.

## Backups
`BackupObject` keeps an encrypted copy of every match, and of the friends list, in a Firestore database in the Firebase account. That is a different company from the live server, so losing the Cloudflare account does not lose a match.

- A match tells it about each saved change, and nobody waits for that. 30 seconds later the newest state goes out, so a disaster can cost at most the last minute or so of planning. Every 6 hours it also looks for changes nobody reported.
- Each match keeps a copy of its last 20 turns and of every 10th turn, and only the last 3 once it is over. At about 40 KB a copy, the free gigabyte holds hundreds of matches.
- Copies are compressed and encrypted before they leave the server, and filed under names that reveal nothing. A match's id is its invitation, so it is never readable there.
- If the friends list is suddenly shorter, or a match cannot be opened, the good copy is not overwritten.
- "Put back" restores only matches that are gone or cannot be opened. One that still works is never touched, because results are final. Players get a fresh 12 hours for the turn.

The "Check match backups" workflow runs daily. It restores some backups into an empty match nobody can reach, undoes that, and fails if anything is wrong, so GitHub sends an email. To repair, run it by hand and choose "Put back matches the server has lost". The log is public, so the server only answers it with counts.

If `TEST_SIGNING_KEY` ever changes, the server files everything again with the new key by itself. Until it has, only the old key opens the backups, so keep the old one for a day. To change what a backup holds, raise `BACKUP_VERSION` in `backup-object.ts` and keep reading the old one.

GitHub stops daily workflows after 60 days without a change to the repository. Backups do not depend on it, but the check does: switch it back on under Actions.

## Notes kept on the phone
Text size, tips already read and the turn last seen are kept by `packages/app/src/ui/storage.ts`. Losing them must be harmless, so never put match progress there.

## Limits of the free plan
- The day's allowance is shared by all matches, so a player can have at most 1,000 actions accepted in a turn, and a refused one saves nothing. Nobody plays anywhere near that. It keeps a broken app from using up everyone's share.
- Late in the largest match, the saved match is about 600 KB (the database allows 2 MB) and its backup about 70 KB (Firestore allows 1 MB).
- Measured on Cloudflare on 2026-12-24 with a full Quick match of five Hard bots, after the balancing: every turn finished and nothing was cut off. Ending a turn took up to 0.85 seconds of computing time, and Cloudflare allows a match 30 seconds. The player waited 0.24 seconds for a typical new turn and 1.9 at worst. Run the "Measure turn time on Cloudflare" workflow again after a change that makes turns heavier. It fails if the match gets stuck.
- The free plan allows 100,000 requests and 100,000 saved rows a day, far above what one group of friends needs.
