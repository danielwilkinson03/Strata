# Build plan

How the finished game is split up, what can be built at the same time, and what must wait. Tick a piece off in the same pull request that finishes it. How the code fits together is in `ARCHITECTURE.md`.

## Decisions this plan makes

Claude chose these, except where it says Daniel did. Daniel can change any of them.

| Question | Choice |
| --- | --- |
| How long is a match? | Blitz: 100 turns, one long sitting. Quick: 160, a weekend. Standard: 300, two to four weeks. Epic: 450, a month or more. Costs shrink or grow with the turn count, so every speed passes through every era. |
| Time limit per turn | 12 hours, set by Daniel, except on a match night. After that, a bot finishes the turn. If no real player shows up for 3 turns in a row, the match pauses until someone returns. |
| When do orders happen? | Daniel chose "instant in peace, together in war". After a confirmation, moves in peace and new cities happen at once and are final. Attacks and armies at war wait until the turn ends. Settlers and Workers never wait. A war with a town counts, raiders do not. |
| Two players at peace want the same empty tile | Whoever confirms first gets it, as Daniel chose. Chance decides, evenly, between units that arrive as the turn ends. The other unit stops beside it, and its player is not told who was there. |
| Two enemies want the same tile, or try to swap places | They fight. If both survive, neither gets the tile. |
| Several units attack one target | All hits land together. The strongest surviving attacker moves in. |
| Two archers shoot each other | Both shots land, even if both units are lost. |
| Two settlers claim the same area | Whoever confirms first gets it. The other keeps the settler. |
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
| Two winners on the same turn with the same score | The country with more technologies wins, then chance. |
| How often are players reminded? | When a turn starts, then after 1, 3, 6, 9 and 11 hours, until they confirm. Daniel chose these. Each player can pick other hours or switch reminders off in Settings. |
| Do reminders pause overnight? | No. Daniel decided they come at any time of day. |
| Reminders for a paused match | When it pauses, then after 1, 3 and 7 days, then no more. |
| How clever are bots? | Easy, Normal or Hard, chosen with the match. Harder bots only plan better: they get no extra gold, no discounts and no secrets. A bot finishing a turn for a person always plays carefully, at any level. |
| Do bots have characters? | Six manners, such as Conqueror or Trader. Every ruler has one. Everyone can look them up. They change what a bot prefers, not what it gets. |
| How a match is won | Conquest, science, culture or diplomacy. The last three can be switched off when the match is made. Daniel decided on 27 December 2026 that no match ends because of its number of turns: each speed only says how many to expect and how long that takes, and play goes on until someone wins. The score wins only if every real player has been conquered and the expected turns are over, so that bots do not play each other for ever. If two countries win in the same turn, the higher score decides, then more technologies, then chance. |
| Science victory | Four space projects in order: a satellite, a Moon landing, an orbital station and a Mars expedition, which then flies for 12 turns at standard speed. It is lost if the city that launched it falls. Everyone hears about each project. |
| Culture victory | Wonders, treasures on display and settled artists make renown abroad from the Printing Press on. It wins once a country's renown in every other country has passed all the culture that country ever made, and only for a country that knows the Internet, so nobody wins this way halfway through. |
| Diplomatic victory | A World Council votes from four fifths of the expected turns on, then after every 4% of them until the match is won. Each country has 2 votes, and 2 more for each allied town. More than 60% elects a leader, and being elected twice in a row wins. Votes are secret until the turn ends, then public. |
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

A notification for each new turn, reminders until the player confirms, a choice of reminder hours, a test button, and tapping one opens its match. Works on Android and in the web version for iPhones. The iPhone app has its settings, and also needs an Apple push key.

## Done: piece 14, iPhone

An iPhone app that builds and plays in the simulator, and a web version for iPhone home screens with sign-in, notifications and play without a connection. Daniel chose to put the web version online on 2026-12-24. The app itself would need the paid Apple Developer Program.

## Done: piece 10, government, culture and artifacts

14 governments, 31 policies, 10 beliefs, 52 great people and 36 treasures, each with its story and source, and the Culture screen.

## Done: piece 11, diplomacy and victory

Treaties, alliances, deals, spies and three more ways to win, with bots that use all of it and the screens under Rivals.

## Done: piece 15, balance

A tool that plays hundreds of bot matches at once (`npm run balance`), and the changes it led to: real choices between governments, wins that come late in the match, more even starts, and bots that finish the wars they begin.

## Done: piece 16, release check

A security review, whole online matches at every speed with the server cut off again and again, limits on graphics memory, and a finished Android build signed with one permanent key. How it runs and feels on a real phone is for Daniel to check.

## Done: piece 22, chat

Messages to everyone or to one player, reactions to messages and to shared news, mute, delete, and a notification that never says who wrote.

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

## Done: piece 19, roads and railways

Workers build a road or railway to any of their own cities, tile by tile, and trade routes slowly pave their own way. Roads halve the time land units need, bridges included, and railways cut it to a fifth. Trade that can follow a road the whole way brings in more. Enemies can tear roads up. Bots join their cities by themselves.

## Done: piece 30, tactics and forts

Attacking an enemy with friends on its other sides makes the blow stronger. Soldiers stop anyone who tries to walk past them. Foot soldiers and guns who stay put dig trenches, and Workers can build forts. The app says what helps or hinders before an attack. Bots use all of it.

## Done: piece 29, city districts

A city can build up to eight districts on tiles around it, each better in the right place. The map shows what every tile would add before the player decides. Buildings in the city make the district they belong to stronger, and enemies can wreck one until it is repaired. Each district has three models, for the first eras, the age of steam and modern times. Bots build and place them too. See "City districts" in `docs/ARCHITECTURE.md`.

## Done: piece 42, companies

A country with two or more sources of one luxury in use can found a company that trades in it. It earns gold and something of its own, such as science for tea, and grows through five sizes the longer it does business. Holding more than half of all sources in the world makes it a monopoly, which earns double. Each of the sixteen companies has a true story from history. Bots found them too, and like to sell the luxury they trade in. See "Companies" in `ARCHITECTURE.md`.

## Done: piece 41, small towns and governors

A settlement can be a small town with one job: farming, mining, trade, a fort, a college or a holy place. It needs no care, counts as half a city for unhappiness, and can become a full city for gold. A country can also appoint up to five of seven governors, more with later eras. Each has one speciality, improves with time in office, and can be sent to another city. Bots use both. See "Small towns and governors" in `docs/ARCHITECTURE.md`, and look at it with `npm run towns-check`.

## Done: piece 50, cities that change sides, and national parks

An unhappy city that lives close to a stronger foreign culture may leave and join that country. Its owner is warned well before, and can keep it with happiness, soldiers or more culture. From Photography on, a city can protect beautiful land around it as a national park, which brings culture, gold from visitors, happiness and renown, and can never be built on. Bots use both. See "Cities that change sides" and "National parks" in `docs/ARCHITECTURE.md`, and look at them with `npm run parks-check`.

## Done: piece 43, generals

Cities can train a general, a real commander from the country's own history. One tap forms an army of up to four soldiers, and the next one sends them all, or lets them attack together. Soldiers near a general fight better, and a general learns skills from their battles. One caught without guards flees to a city, badly wounded. Bots train generals and keep them with their soldiers.

## Done: piece 52, the advisor

A light bulb on the map opens an advisor. It lists what to watch out for, where a Settler should found a city, what idle cities could make and what to study, each with the reason, and most of it can be followed with one tap. It can also be asked about one city, or about research alone. It only speaks when asked and knows only what the player can see. See "The advisor" in `docs/ARCHITECTURE.md`.

## Done: piece 53, second balance and release check

Several hundred bot matches at all four speeds with everything in. Later eras now take longer, so matches use most of their turns and the World Council gets to meet: they usually end about nine tenths of the way in. Also evened out: five countries, four governments, the Arts Quarter and when the sea first rises. Whole online matches with the server cut off again and again, one of them with a real defeat. What only a real phone can show is on a list for Daniel.

## The second round: features Daniel chose

On 2026-12-24 Daniel went through 60 ideas and said yes to 53. They make up pieces 17 to 52, and piece 53 checks the whole. The wave shows when a piece can start at the earliest. It may start as soon as the pieces it waits for are merged, even if the rest of the earlier wave is not.

### What Daniel decided

| Question | Decision |
| --- | --- |
| Do rulers change? | Yes, a few times in a match, and their abilities change too. It does not have to match real lifespans. |
| Who plays during a holiday? | A bot. There is no option for another person to take over. |
| How long is a turn on a match night? | The players choose. It starts at 5 minutes. This is the one exception to the 12 hours. |
| What are discoveries called? | Real landmarks and wonders keep their real names, and the discoverer gets the credit. |
| How real is the Earth map? | True starting places are an option. A second option makes the power of countries realistic, from their place and history: ancient Rome dominates, and later the United States and China are superpowers. |
| How should soldiers look? | Made in Blender, as realistic and detailed as reasonably possible, and changing realistically through the eras. |
| How much vibration? | As much as possible without being annoying. |
| What was turned down? | Teams, 2 to 8 countries, a weekly challenge, goods made in steps, a map maker, historical scenarios, and changing country every era. Do not build these. |

### What Claude chose

Daniel can change any of these.

| Question | Choice |
| --- | --- |
| When do rulers change? | Three times: after each quarter of the match, on the same turn for everyone, so luck gives nobody an edge. Successors are real people. |
| Who comes next? | You choose between two, up to the turn it happens. Whoever you pass over is offered again. Nobody sees your choice, and without one the first of the two follows. |
| What do rulers bring? | Each country has five, all good at something else, such as science, trade or defence. It helps the whole country while they lead it, and is worth more later in a match. |
| How are rulers drawn? | The app paints them itself from shapes, so they are sharp at any size and need no download. They loosely follow well-known statues, coins and paintings, and are imagined where there are none. |
| When does a ruler speak? | When you meet, when a war or peace between you begins, and on the Rivals and trade screens. In writing only, because free voices do not sound good enough. |
| What does a face give away? | Nothing new. Moods follow what you can already see, such as a war, a treaty or an embargo. |
| Which rulers are there? | Only people who ruled before 1914, as with the first leaders. Their order in a match is not their real one. |
| What about matches that already began? | They go on under the leader they had, and join in at the next change. |
| How does a match night start and end? | Every real player still in the match has to agree. Any of them can end it, and the next turn then has 12 hours again. Running out of time works as it does now: a bot finishes the turn. A proposal lapses after an hour. The night also ends when someone misses 3 turns in a row or comes back without having agreed, or when fewer than two players are left. |
| How do days away work? | A player sets them once for all their matches. The bot also finishes the turn being played when they begin. Friends see until when it plays, but not plans for later. |
| How bad are natural disasters? | They wound units, wreck improvements and can cost a city food or a citizen, but never destroy a unit or take a city. Every one is announced at least a turn ahead to whoever can see the place, an eruption two. |
| Where do they strike? | Anywhere that fits, by chance alone, whoever owns the land. The area is then left alone for a while, and the first twentieth of a match is calm. |
| Can they be good or be prevented? | Floods and ash often leave richer soil for good. Levees keep floods away, and that soil with them, and an Aqueduct spares a city from drought. |
| Which matches have them? | New ones, unless whoever makes the match switches them off. A match begun before them stays without. |
| Is realistic power fair? | No, and the screen where a match is made says so. It is off unless chosen, and is left out of the balance checks. Such a match is listed in the hall of fame but does not count. |
| How strong is every country, and when? | Five levels, from minor country to superpower, set for all nine eras in `content/power.ts`. They are Claude's reading of history and not a measurement. A country gets stronger cities and soldiers with each level. When it rises, people and Settlers come. When it falls, people leave. |
| When does power change? | When a new era begins on the calendar, for everyone at once, whatever they have learned. Everyone can see how strong everyone is. |
| How late can a match start? | In any era up to the Modern one. It begins on the turn that era begins on, so it is shorter. Everyone gets the same: all earlier technologies, more Settlers, Workers and soldiers, gold, and culture and faith to spend. New cities are larger and have some buildings. |
| What does a shuffled tree change? | Technologies trade places within their era. The tree keeps its shape, everyone gets the same one, and everyone can see it from the start. |
| How true are true starting places? | As close to the real capital as the map allows, and never more than 3 tiles away. Crowded neighbours give way a little. Bots choose countries that are far apart. Land that is too small or too poor for a first city is made a little better, as with Japan and England. |
| Who can see the name of a discoverer? | Only countries that have met them, as with wonders. Names come from lists of real names, so nobody types one. |
| Who may use a road? | Everyone, except on the land of a country they are at war with. An invader gets no help from its victim's roads. |
| Where can a road go? | On a country's own land or on nobody's. Traders may also pave land of others that they pass through in peace. |
| What do roads cost? | Only a Worker's time: 2 turns a tile for a road and 3 for a railway, at standard speed. There is no upkeep. |
| How much does flanking help? | 15% more strength for each friend on another side of the enemy, at most 30%. It counts for hand-to-hand attacks on land, not against cities, forts or for shooting. |
| Who holds the line? | Every land soldier except Scouts. An enemy who steps next to one stops there for the turn, but may always take one step, or attack. Scouts, helicopters and ships slip past. |
| How do trenches work? | Foot soldiers and guns who fortify for 2 turns defend at +50% instead of +25%, until they move. |
| How do forts work? | A Worker needs Masonry and 5 turns at standard speed. Whoever stands in one defends at +60% and cannot be flanked, so an enemy can use it too. It can stand on nobody's land, to guard a pass. Workers on automatic never build one. |
| When can a city change hands in a deal? | Only in a deal that ends a war, at most 3 from each side, and never a capital or a last city. So nobody can hand their country to a friend in peacetime. |
| What does reputation do? | Trust runs from 0 to 100 and starts at 50. It changes what foreign trade pays by up to a quarter, how fast goodwill in towns fades, and how bots deal. |
| When does the World Council vote on rules? | At 50% of the expected turns and after every 8% from then on, in every match. Two proposals are drawn by chance and announced at least 3 turns ahead. More votes for than against passes, and a tie changes nothing. A rule in force can come up again to be ended. |
| Which rules? | Free trade, a tax on luxuries, limits on armies, freedom for towns, a relief fund, shorter working days, world heritage, open science, a ban on nuclear weapons and a tax on carbon. Numbers are in `content/laws.ts`. |
| How do you bargain for votes? | A vote on a rule, or for a leader, can be promised in a deal. The promise votes for whoever does not vote. Voting the other way breaks it. |
| When can others join forces? | When someone takes a capital or uses a nuclear weapon. Everyone who has met those involved has 4 turns to sign up at standard speed. With two or more members, all go to war together at no cost in trust. |
| How much does a general help? | Soldiers of the same country within 2 tiles are 10% stronger in attack and defence. Two generals do not add up. It is a bonus worth having, but numbers, ground and flanking still matter more. |
| How many generals can a country have? | One at a time, two from the Medieval Era and three from the Industrial Era. |
| What is an army? | Up to 4 land soldiers who march at the speed of the slowest. The general's order becomes an ordinary order for each of them, which can still be changed one by one, so an army can do nothing that ten taps could not. |
| Can a general die? | Only in a nuclear blast, or if the country has no city left. Caught alone, a general flees wounded and loses the army, so nobody loses one with many skills to a single mistake. |
| Who sees a general? | Everyone who can see the tile, with the name and skills. Which soldiers belong to an army stays secret. |
| How does a general look? | As its time would, by the calendar: on horseback, later as an officer, then in a car. It never shows how far a country has come. |
| What does a coalition have to do? | Free the capital, or take any one city after a nuclear attack, within 30 turns at standard speed. Each member then gets gold and 15 trust. A freed capital goes back to its country. |
| Can a promise be broken? | Yes, unlike a truce. It costs a lot of trust, and gives the other side a good reason for war. |
| Who hears of what a country did? | Everyone who has met both sides, once the turn has ended. This includes spies who were caught and deals that were not kept. |
| What do pirates do? | They sail from raider camps beside open sea, at most one ship from each. After lying in wait for a turn, they rob a trade route of a city within 3 tiles, or wreck a farm on the shore. They leave cities alone and keep clear of walls. |
| How does paying raiders work? | A camp takes gold to leave a country alone, and is then safe from it too, or for more gold bothers a rival it can reach. A treaty or a promise not to attack rules that out. When two countries want one camp, chance decides and the other keeps its gold. |
| Does a victim learn who sent raiders? | Only by taking the camp. That costs the payer trust and gives the victim a reason for war. |
| How do hired soldiers work? | From Currency on, at most 4 at a time, for about 12 turns at standard speed. No upkeep, no resources, no upgrades. Their weapons follow the calendar, so a peaceful country that fell behind can defend itself. |
| How do names work? | A country gets a real name from its own list for what it finds, and may choose another one once. Players who have not met it see the place without its name. |
| Who can search an abandoned settlement? | Any unit, not only a Scout, so losing a Scout early does not cost a country its share. Three of equal worth lie around every start. |
| What happens to a list that gets stuck? | Something that is not possible yet keeps its place, and the city goes on with what follows it. Lists hold up to 8 things, and give nothing that choosing by hand each turn would not. |
| What may units do alone? | Scouts explore and Workers improve the land. They avoid danger they can see, never attack, and obey again as soon as they get an order. |
| When does a wonder get a film? | When you finish one yourself, after the battles of that turn. It lasts 16 seconds, can be skipped, and can be watched again from the city's overview. A rival's wonder is only news, because its place may be secret. With "Less movement" on, the story appears without a film. |
| What vibrates? | A faint tick for buttons and orders, and stronger patterns for battles, news and finished wonders. Settings has "Everything" (the start), "Big moments" and "Off". The web version on iPhones cannot vibrate, because Apple does not allow it. |
| What do towns ask for? | A trade route, a luxury on loan, a building, a great person, a soldier near by, or the end of a raider camp. All countries a town knows get the same request, and everyone who does it in time is thanked, so nobody has to be first. The exception is a camp, which only one can clear. |
| How much is a request worth? | 45 standing, and goodwill there fades half as fast for a while. Gifts of gold buy less as the eras pass, so helping counts for more. Ignoring a request costs nothing. |
| What does each town give its ally? | Something no other town gives, from its own history, such as an extra trade route from Ragusa. |
| What may chat reveal? | Only what players write. A message never carries match data, and the server checks who may read it. |
| What makes a country special? | One ability, one unit and one building each. The own unit and building take the place of an ordinary one at the same price and time, only better, so nobody has to choose them. |
| Do strengths follow a captured city? | No. A building of its old country's own becomes the ordinary one. |
| Do matches that already began get them? | Yes, from their next turn, for every country at once. |
| Who can write to whom? | Every real player in a running match, also before their countries have met. They are friends in real life. |
| How do beliefs travel? | Along trade routes with other countries, both ways, and with pilgrims, who cost faith and also visit towns. A city shares a country’s beliefs once 40% of its people do. That brings 1 gold and 1 culture a turn, and 1 culture to the city itself, so being visited never hurts. War and embargoes stop it. |
| What happens to faith after the last belief? | Enough for one group of pilgrims is saved. The rest adds to culture, as before. |
| What do false reports do? | They cost a country 10 trust, which fades. Others hear that nobody has shown proof, the country itself knows that they are false, and a second one does not add to the first. |
| Can any treasure be stolen? | Only one that is on display. A guard makes it harder. |
| What happens to a spy who is caught? | They are held in that city. Another spy can free them with their skill. If nobody does, someone new comes after the same time as before. |
| How much is a deed worth? | 30% of the technology it belongs to. All technologies cost a little more in return, so matches last as long as before. |
| How do goals work? | At four moments in a match you choose one of three. Reaching it in time earns a lasting strength and 15 points. Missing it costs nothing. A bot that plays for someone who is away never chooses for them. |
| Can rivals see your goal? | No, only your score. |
| What brings a golden or a dark age? | Great deeds in the era before, such as a wonder or a voyage round the world. Each counts once. Golden ages come in about a third of all cases and dark ones in about a sixth. |
| What does an age do? | A golden one makes cities happier and brings a focus you choose, such as learning or trade, not the same as last time. A dark one takes 1 happiness and 5% of gold and culture, and lets you choose how to get through it. |
| What is the way back? | In a dark age every great deed brings 1 fame more, and less is expected of you. Going straight to a golden age makes it an age of renewal, with two focuses. |
| Is it easier for whoever leads? | Large countries need more fame, and after a great era people expect more. It is settled as an era begins, so you can plan for it. |
| Who sees which age you are in? | Everyone who has met you. How much fame you have stays yours. |
| How often does history ask for a decision? | Ten times in a full match, for every country alike, spread evenly. Only which event comes, and on which turn, is chance. There are 47, and none comes twice to the same country in a match. |
| How do events fit the match? | Each needs something to be true, such as a war, a wonder being built or a full treasury. What is happening right now is likelier to come up. |
| Can an answer go wrong? | Not by surprise. Everything it brings is shown before choosing, also what comes many turns later and what would double it. One answer is always free, and happens after five turns at standard speed if nobody chooses. |
| Who sees what a country decided? | Nobody, until the match is over. Then everyone can read what each country chose. |
| How does the advisor work? | It thinks like a careful, neutral bot and gives up to three suggestions a city, best first. It is there in every match, for everyone, and never opens by itself. |
| When do crises come? | Three times: at the end of the Classical, Renaissance and Modern eras, for everyone at once and with a warning. Chance decides only between a plague and peoples on the move, and both come before either comes again. |
| What does a plague do? | Ill cities make a fifth less, do not grow and lose people. Every country gets Healers for free, who stop the deaths and halve the time. Closing the gates of a city keeps the plague out or in, but costs its trade. |
| What do peoples on the move do? | They walk to a city. The player gives them a home for gold, and the city grows, or lets a soldier see them on. Whoever nobody helps lives off the land and in the end takes up arms. |
| What does a crisis bring? | For 25 turns at standard speed, better science and growth after a plague, or culture, production and happiness after peoples on the move. It depends on the share handled well, so small countries have the same chance. Help abroad counts too. Doing badly has no punishment of its own. |
| When are the World’s Fairs and Olympic Games? | Five times, at 13, 45, 56, 67 and 77% of the match, for about 6% of it each. The dates are the same for everyone and known from the start. |
| What do they cost? | 10, 25 or 50% of all production, or nothing. It can be changed on any turn. |
| How are medals won at them? | Silver and bronze go by the size of the country, so everyone can win one. Gold goes to whoever gave the most. Things such as luxuries or treaties make work count for up to half as much again. |
| What are those medals worth? | 14, 8 or 4 points for good. For a tenth of the match, Games bring happiness and growth, and fairs bring science and culture. Gold also gives a vote in the World Council. |
| Which news can be reacted to? | News that another real player heard too, such as a finished wonder, or a war or peace between the two. |
| What does the film of a match show? | A flat map of the whole world from the first turn to the last, with stops at about 20 great moments, some of every country, and the scores. It takes up to a minute. Nobody can see it before the match is over. |
| What are the medals at the end of a match for? | Fun. There are 18, for unusual feats, and they add nothing to a score. If more than two countries did equally well, nobody gets that medal. |
| Which matches count in the hall of fame? | Those with at least two real players. A match alone against bots is listed only. Someone who had left when a match ended gets no win, medal or record from it. |
| Who sees the hall of fame? | Everyone on the friends list. It shows names, countries, scores and medals of all finished online matches. |
| What does the widget show? | Matches with friends that are being played, the most urgent first: your move or who is still playing, and a running clock. Tapping one opens it. Practice matches have no clock, so they are not on it. |
| What does each country's tune sound like? | Eight are real old songs, such as Sakura Sakura for Japan. The other twelve were written for Strata, because no old tune was found whose age and notes are both certain. Each has four versions and grows when you reach the Medieval, Industrial and Atomic Eras. |
| Whose tunes do you hear? | Your own most often, and in peace those of countries you have met, always in the style of your own era. |
| When does an ally see a mark? | At once, like a chat message, because it is only words and never a move. The author picks which allies see it, and it disappears for them when the alliance ends. |
| What do map views show? | Only what the country already knows. An enemy out of sight never shows up as danger. |
| What can a player do whose country has fallen? | Take over an independent town they know, and play on by the usual rules. Everyone waits for that choice once, for one turn. Whoever only watches can still choose later. Bots that have fallen stay out, so that towns are left for real players. |
| What does a town start with? | Its land and soldiers, one more soldier, a Worker, buildings of past eras and a little gold. Its leader keeps what they know and also learns what the town knows. Old wars and treaties end, but reputation stays. |
| Can a town win? | No, and it cannot make Settlers. With 3 cities, by war or in a peace deal, it counts as a country again and both limits are gone. So a defeat is never quite the end, but nobody gains by losing. |
| How does a town help someone? | It stands by one country, which gets all that the town’s ally got before. It can also trade, fight, spy and vote like any country. |
| Which districts are there? | Eight: Campus, Port, Sacred Precinct, Garrison, Market Quarter, Industrial Quarter, Arts Quarter and Gardens. A city has one of each at most. |
| How many districts does a city get? | One, and another for every four citizens. A city that shrinks keeps what it has. |
| What makes a good place? | Each has its own neighbours that help, such as mountains for a Campus. The map shows what every free tile adds, and marks the best one, so nobody has to count. |
| Do buildings need a district? | No. Buildings stay in the city, and strengthen the district they belong to. So matches that already began lose nothing. |
| Can a district be lost? | It can be wrecked, and repairs itself in 5 turns at standard speed once no enemy stands on it. A captured city keeps its districts. |
| What does a company need? | Two sources of one luxury in use on your own land. Borrowed ones do not count, and ones lent to others still do. |
| How many companies can a country have? | One for each of Guilds, Banking and Economics, and one per luxury. The first costs 100 gold at standard speed, and each one after that 100 more. |
| How does a company grow? | By itself, after 12, 30, 55 and 90 turns of business at standard speed. With fewer than two sources it stands still but keeps its size. |
| What is a monopoly? | More than half of all sources on the map, whether anyone uses them or not. It doubles what the company earns. |
| Can a company be lost? | If its city is captured or handed over, it moves to another city and loses a size. It is gone only if no city is left. |
| What do others learn? | Those who have met you hear of your companies, their size and your monopolies, but not the city, earnings or number of sources. |
| Which cities can be small towns? | Any except the capital and cities with a wonder, a district, more than 6 citizens or more than 3 buildings. A new settlement starts as a full city, and its card offers to keep it small. |
| What does a small town cost? | Nothing, but its new job takes 3 turns to learn at standard speed. Turning it into a full city costs gold, more in later eras, so nobody switches back and forth. |
| Where does a small town's food go? | Half of what a farming town can spare goes to the nearest full city. A mining town sends all its production. Other towns sell their production for gold. |
| How do governors improve? | With turns in office: experienced after 25 and at their best after 70, at standard speed. They keep this when moved or when their city is lost. |
| When does a city change sides? | When it is unhappy and a foreign culture is stronger there than its own, for 15 turns at standard speed, or half that in unrest. No luck is involved. |
| What makes a foreign culture stronger? | All the culture that country ever made, and large, close cities, wonders and a capital within 10 tiles. The country's own cities hold it in the same way, and soldiers in the city add 25%. |
| Which cities never leave? | Capitals, a country's last full city, and the city that guides a ship to Mars. Nobody joins an enemy, and a country loses one city a turn at most. Allies do draw each other's cities, because nearly all neighbours are allies by then. |
| Who is told? | The owner, at the start and near the end, with the number of turns. The country it looks to hears that it wants to come, but not how long that takes. |
| What does a national park need? | Photography, gold, and at least three tiles of mountain, forest, rainforest, marsh, oasis or natural wonder that nobody has built on. A city can have one, and it is for good. |
| Can a park be lost? | Only with its city. An enemy can keep visitors away but not destroy it. |
| Can others see governors? | No. Others see a town's job, because it shows on the map, but not who governs a city. |
| What does muting do? | It hides all that player writes and their reactions, and stops notifications about them. They are not told. |
| How does power work? | All cities of a country share it. Factories and later buildings give half without it. Clean power is used first, so building it cuts carbon by itself. |
| How bad does the climate get? | With the bots' habits the sea first rises in the last quarter of a match. It takes only flat land beside the sea, never a city, and everyone is warned some turns ahead. |
| Can it be stopped? | Yes. Burning less, taking carbon back out of the air and a tax on carbon by the World Council cool the world, and the sea falls again. Sea Walls keep a city's land dry. |
| Who sees who is to blame? | Everyone. Each country's share of the carbon is public, under its own name once you have met it. |
| Can climate change be switched off? | Not for now. A match begun before it stays without. |

### Wave 4: can start now, side by side

| # | Piece | What it delivers | Mostly touches | Waits for |
| --- | --- | --- | --- | --- |
| 17 ✓ | Country strengths | One ability, one unit and one building of its own for each of the 20 countries, from its real history, with sources | `content/civs.ts`, `units.ts`, `buildings.ts`, `effects.ts` | nothing |
| 18 ✓ | Lists and units that work alone | What a city makes next, a distant technology to work towards, Scouts that explore and Workers that improve land until called back | `actions.ts`, `CityPanel`, `Research`, `UnitCard` | nothing |
| 19 ✓ | Roads and railways | Trade routes and Workers leave roads. Faster movement, railways later, drawn on the map | `turn/movement.ts`, `turn/trade.ts`, `map/land.ts` | nothing |
| 20 ✓ | Peace terms and reputation | Cities, payments and promises in peace deals, reasons for war, countries that remember, embargoes and public statements | `diplomacy.ts`, `turn/deals.ts`, `Talk`, `Rivals` | nothing |
| 21 ✓ | Match nights and holiday cover | A short turn timer for an evening together, and days on which a bot plays for someone | `packages/match`, `match-object`, `Lobby` | nothing |
| 22 ✓ | Chat and quick reactions | Messages to everyone or to one player, reactions to news, mute and delete | new server and screen files | nothing |
| 23 ✓ | Names and finds | Discoverers name rivers, ranges and deserts, and are credited for real landmarks. Finds for early explorers | `world/discovery.ts`, `mapgen.ts` | nothing |
| 24 ✓ | Weather, seasons and night | Clouds, rain, snow and city lights after dark, with a switch | `packages/app/src/map` | nothing |
| 25 ✓ | Soldiers in national dress | Blender models of soldiers for each part of the world, changing realistically through the eras. 82 models for six parts of the world, and one for each of the 20 units of piece 17 | `art`, `map/models`, `formation.ts` | nothing |

### Wave 5

| # | Piece | What it delivers | Mostly touches | Waits for |
| --- | --- | --- | --- | --- |
| 26 ✓ | Wonder films and vibration | The camera circles each finished wonder as it rises. Vibration wherever it helps | `Small`, `MapView.ts`, new `touch.ts` | 24 |
| 27 ✓ | Rulers | Two leaders to choose from for each country, and a few successions in a match, each with other abilities | `content/civs.ts`, `Setup`, `bots/leaders.ts` | 17 |
| 28 ✓ | Learning by doing and personal goals | A record of each country’s deeds. Deeds give a head start on technologies and fulfil chosen goals | `feats.ts`, `turn/feats.ts`, `Research`, `Goals` | 18 |
| 29 ✓ | City districts | Campuses, harbours, industry and more on tiles of their own, better in the right place, with models | `cities.ts`, `content/buildings.ts`, `CityPanel`, `scenery.ts` | 17, 18, 19 |
| 30 ✓ | Tactics and forts | Flanking, holding the line, trenches and forts | `strength.ts`, `turn/movement.ts`, `terrain.ts` | 19 |
| 31 ✓ | Pirates and hired soldiers | Raiders at sea, paying raiders to leave or to bother a rival, soldiers for rent | `world/raiders.ts` | 23 |
| 32 ✓ | Requests from towns | Towns ask for things, and each gives its ally something unique | `world/towns.ts`, `Towns` | 20 |
| 33 ✓ | World Council and coalitions | Votes on real rules from the middle of the match, bargaining for votes, and coalitions against a threat | `victory.ts`, `turn/victory.ts`, `Winning` | 20 |
| 34 ✓ | Natural disasters | Floods, volcanoes, droughts and storms, richer soil afterwards, a warning where nature gives one, and a switch | new `turn/disasters.ts`, `map/effects.ts` | 23, 24 |
| 36 ✓ | Map views, pins and shared plans | The map coloured by resources, city places, danger or trade. Private notes, and marks for allies | `packages/app/src/map`, new `pins.ts` | 19, 24 |
| 37 ✓ | Home screen widget | Whose turn it is and the time left, on Android, and in the iPhone app once that can be installed | `packages/app/android`, `packages/app/ios` | 21 |

### Wave 6

| # | Piece | What it delivers | Mostly touches | Waits for |
| --- | --- | --- | --- | --- |
| 35 ✓ | Match rules and the real Earth | Start in a later era, no nuclear weapons, more raiders, a shuffled technology tree, true starting places on Earth and realistic power | `content/matchrules.ts`, `content/power.ts`, `techtree.ts`, `RulesPicker` | 17, 21, 23, 27 |
| 38 ✓ | Portraits of the leaders | An illustrated portrait for every ruler, with moods, and lines of their own when you meet, trade or fight | `portraits`, `Talk`, `Rivals`, `Audience` | 20, 27 |
| 39 ✓ | Golden and dark ages | Deeds in each era lead to a golden or a dark age, with a way back | `ages.ts`, `turn/ages.ts`, `Ages` | 28 |
| 40 ✓ | Events with a choice | Moments from real history that fit what is happening, some with effects many turns later | `content/dilemmas.ts`, `dilemmas.ts`, `turn/dilemmas.ts`, `Moments` | 27, 28 |
| 41 ✓ | Small towns and governors | Settlements with one job that need no care, and governors who shape important cities | `cities.ts`, `CityPanel`, `Country` | 29 |
| 42 ✓ | Companies | Found a company on several sources of one luxury, and reach for a monopoly | new `companies.ts`, `turn/economy.ts` | 29 |
| 43 ✓ | Generals | A general moves several units as one, helps them fight and learns skills | `turn/movement.ts`, `strength.ts`, `UnitCard`, `bots/army.ts` | 30 |
| 44 ✓ | Power and climate change | Power for factories, coal and oil that warm the planet, rising seas, and clean energy | new `turn/climate.ts`, `content/buildings.ts` | 29, 34 |
| 45 ✓ | Travelling beliefs and more for spies | Beliefs that spread along trade routes, false reports, helping a spy escape, stealing treasures | `turn/society.ts`, `content/missions.ts`, `turn/spies.ts` | 19, 20 |
| 46 ✓ | A role for the defeated | A player without cities takes over an independent town | `packages/match`, `world/leads.ts`, `Lead` | 21, 32 |
| 47 ✓ | Hall of fame and the story of the match | Results and medals kept for the group, and a film of the whole match that can be saved as pictures | new server file, `Ending`, `playback.ts` | 28 |

### Wave 7

| # | Piece | What it delivers | Mostly touches | Waits for |
| --- | --- | --- | --- | --- |
| 48 ✓ | Crises | Plagues and peoples on the move at the end of an era, dealt with on the map, rewarded when handled well, and optional | `content/crises.ts`, `crises.ts`, `turn/crises.ts`, `Crises` | 34, 39, 40 |
| 49 ✓ | World’s Fairs and Olympic Games | Shared events with prizes for what each country gives | new `turn/fairs.ts` | 28, 33 |
| 50 ✓ | Cities that change sides, and national parks | Unhappy cities near a stronger culture may leave. Protected land brings culture and visitors | new `drift.ts`, `parks.ts`, `Parks` | 39, 41 |
| 51 ✓ | Music for each country | A theme for each country that grows through the eras | `tools/audio`, `packages/app/src/audio` | 27 |

### Wave 8: finishing

| # | Piece | What it delivers | Mostly touches | Waits for |
| --- | --- | --- | --- | --- |
| 52 ✓ | Advisor | Suggestions with reasons for building, research and danger, from what the player can see | `bots/advisor.ts`, `guide/advice.ts`, `Advisor` | all of waves 4 to 7 |
| 53 ✓ | Second balance and release check | Balance, bots, tips, encyclopedia, long matches, speed and battery with everything switched on | everywhere | all others |

### Extra rules for this round

- Matches are being played while this is built. A new system must also work in a match that began without it, or stay off there. Test it with a save from before the change.
- Every piece brings its bots, its encyclopedia page, its tips and its fairness tests. Piece 53 is not the place to catch up on them.
- A piece that changes how a match plays runs `npm run balance` before merging, and one that changes the end of a turn or saving also runs `npm run long-check`.
- Luck may add surprise, but must not decide a match: give everyone the same chances and, where it fits, a warning.
- Pieces that change a rule in `CLAUDE.md` or `PRODUCT.md`, such as the 12 hours in piece 21, change it there in the same pull request.
- New models and effects have to stay within the limits in `art/README.md`, and keep the map smooth on a Pixel 9 Pro.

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
