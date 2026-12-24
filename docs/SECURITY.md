# Security principles

## Who uses it and where it runs

Daniel and his friends, on their own phones, connected to a shared game server. The code is public, so assume a player can read all of it and can alter their copy of the app.

## What matters most

1. Match progress is never lost.
2. No player can cheat or see what they shouldn't.
3. Players' accounts and personal details stay private.

## What could go wrong, and the rule for each

| Risk                                                     | Rule                                                                                                                                                                   |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A match is lost or damaged                               | Save each action completely or not at all. Keep automatic backups away from the live server, and test restoring one before the first release.                          |
| An altered app sends illegal moves                       | The server checks every action: who sent it, whether it is for the current turn, whether that player has already confirmed and whether the rules allow it.             |
| A player sees hidden information                         | The server removes it before sending. This also covers other players' actions and orders in the current turn, notifications, error messages and logs a player can see. |
| A player replays a turn for a better result              | The server records each result as it happens. Closing, reinstalling or going offline never rolls it back.                                                              |
| The same action arrives twice                            | Give each action a unique ID and apply it only once.                                                                                                                   |
| A delayed action or confirmation lands on the wrong turn | Every action and confirmation carries its turn number. The server rejects any that is not for the current open turn.                                                   |
| A crash leaves a turn half-ended                         | Save the change of turn completely or not at all, exactly once, and finish it automatically after a restart.                                                           |
| Someone plays as another player                          | Require sign-in, and check on every request that the account owns that seat. Use an established sign-in service instead of storing passwords.                          |
| A key leaks through the public repo                      | Keep keys in environment variables or GitHub secrets. If one is ever committed, replace it at once; deleting it is not enough.                                         |
| An outsider's pull request runs our automation           | Never give secrets to automation triggered by outside contributions. Give each workflow the least access it needs.                                                     |
| Personal details are exposed                             | Collect only what sign-in and notifications need. Ask for no phone permission the game does not use.                                                                   |

## Accepted risks

- Anyone can read the source code. The game must be secure even so.
- Friends can share what they know outside the game. Software can't prevent that.

## Reporting

Never describe an unfixed weakness in this repo, including in issues, commits and pull requests. Tell Daniel privately in chat.
