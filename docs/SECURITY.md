# Security principles

## Who uses it and where it runs
Daniel and his friends, on their own phones, connected to a shared game server. The code is public, so assume a player can read all of it and can alter their copy of the app.

## What matters most
1. Match progress is never lost.
2. No player can cheat or see what they shouldn't.
3. Players' accounts and personal details stay private.

## What could go wrong, and the rule for each
| Risk | Rule |
|---|---|
| A match is lost or damaged | Save each action completely or not at all. Keep automatic backups away from the live server, and test restoring one before the first release. |
| A backup is read by a stranger or used to undo a turn | Encrypt it before it leaves the server. Never put one in this repo, its workflow logs or its artifacts. A restore may only replace a match that is gone or cannot be opened. |
| An altered app sends illegal moves | The server checks every action: who sent it, whether it is for the current turn, whether that player has already confirmed and whether the rules allow it. |
| A player sees hidden information | The server removes it before sending. This also covers other players' actions and orders in the current turn, notifications, error messages and logs a player can see. |
| A player replays a turn for a better result | The server records each result as it happens. Closing, reinstalling or going offline never rolls it back. |
| One app floods the server and holds up every match | Limit how much one player can send in a turn, and write nothing for a refused request. |
| Someone is rushed or locked out by a short turn | A match night needs a yes from every real player taking part, to that exact number of minutes, within an hour. Any of them can end it, and it ends by itself when one of them stops playing. |
| The same action arrives twice | Give each action a unique ID and apply it only once. |
| A delayed action or confirmation lands on the wrong turn | Every action and confirmation carries its turn number. The server rejects any that is not for the current open turn. |
| A crash leaves a turn half-ended | Save the change of turn completely or not at all, exactly once, and finish it automatically after a restart. |
| Someone plays as another player | Require sign-in, and check on every request that the account owns that seat. Use an established sign-in service instead of storing passwords. |
| A key leaks through the public repo | Keep keys in environment variables or GitHub secrets. If one is ever committed, replace it at once; deleting it is not enough. |
| An outsider's pull request runs our automation | Never give secrets to automation triggered by outside contributions. Give each workflow the least access it needs. |
| Someone reads a private message | The server checks for every request and every live update who may read it, and answers as if it did not exist. Messages never go into logs, notifications or backups. |
| A notification reveals something | It shows on a locked phone, so it says only what everyone in the match knows. Signing out stops them, so the next person to use the phone never gets them. |
| A widget's key is taken from a phone | It can only read whose turn it is in that player's matches: no moves, no messages and nothing hidden. The server keeps only a hash of it. Signing out or being removed ends it. |
| Someone slips code into the web version | The page may only run its own code and Google's sign-in helper, and only talk to the game server and Google. `tools/online/web.mjs` sets this. |
| Personal details are exposed | Collect only what sign-in and notifications need. Keep sign-in tokens and internet addresses out of the server's logs. Ask for no phone permission the game does not use. |

## Accepted risks
- Anyone can read the source code. The game must be secure even so.
- Friends can share what they know outside the game. Software can't prevent that.

## Reporting
Never describe an unfixed weakness in this repo, including in issues, commits and pull requests. Tell Daniel privately in chat.
