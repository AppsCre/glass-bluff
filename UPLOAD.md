# Glass Bluff · OpenGame upload sheet

Status on 18 December 2026: **published** at https://opengame.io/g/wep6mjbcr8, entered in Game Jam #1 (Party, social & sandbox).
Online play is live through the free Render room server https://glass-bluff-rooms.onrender.com (sleeps after 15 idle minutes; the first player waits up to a minute). Listed as private lobbies, 1–16 players.

Game Jam #1 closes **18 December, 11:59 pm Pacific** (19 December 08:00 UTC).
Each account may enter 2 games. Echobound is already on this account, so Glass Bluff
would be the second and last entry.

## Listing

| Field | Value |
| --- | --- |
| Title | Glass Bluff |
| Short pitch | Build your mirror. Break their plan. |
| Description (in `opengame.json`) | Porcelain guests race to rebuild their hand mirrors in a candlelit manor. Grab glass, fit it, then light your whole mirror in the upstairs Ballroom, while rivals frame you directly or through wall mirrors to knock pieces loose. |
| Jam track | `party-social-sandbox` (Party, social & sandbox). The game is a party race built around outwitting other guests. |
| Models used | `claude-code,claude,antigravity,gemini,nano-banana,gpt,blender`: code with Claude Code, Antigravity and Gemini; figurine art with Nano Banana; the cover with Codex image generation (GPT); chandelier, mirror glass and figurine rigs in Blender. Music in `AiStudios/`: not yet listed. |
| Players | 1 player against bots in the OpenGame build. See Multiplayer. |
| Controls | WASD move, Shift run, mouse or arrows look, E pick up and hold E to fit or light, Space or left click frame a rival, V camera, M map, Tab standings, P menu. |

## What a new player gets

1. Title screen over a short loop filmed from real play, with the illustrated cover as fallback.
2. **Shard Race** is the first button. Pick a guest, then **Race 3 bots** or **Duel 1 bot**.
3. In the match, prompts appear only when needed: at a shard, when fitting, when the
   mirror is whole. A solo race against three bots lasts about a minute and a half.
4. **Points Soirée**, **Explore alone** and **More ways to play** stay available.

## Multiplayer

**What works today:** private houses for up to 32 people with names, invite links,
six-character codes, host controls, bot fill, reconnection and rematch. They run on
our own Node server (`npm start`), on one computer or a trusted local network.
Socket tests cover 32 clients, host handoff, reconnection, shard theft and rematch.

**On OpenGame:** OpenGame hosts static files only and runs no game servers. Without a
public room server, online play cannot work there. The game detects this: on an
`opengame.gg` address with no server configured, it hides **Play together**,
**Play with friends** and the "Best with friends." note. Everything offline works.

**To turn online play on later** (needs a host for the Node server with TLS, for
example Fly.io, Render or a VPS):

1. Run `npm start` on that host behind `https`, so it is reachable as `wss://<host>`.
2. Set `ROOM_ORIGINS` on the server to the game's exact origin, the `data.gameOrigin`
   that `opengame deploy` prints (such as `https://abc123.opengame.gg`). Never a
   wildcard on `opengame.gg`: other people's games are served there.
3. Build with `VITE_MANOR_WS_URL=wss://<host>/manor` (and `VITE_ROOM_URL=wss://<host>/rooms`
   for the Silver Salon duel), then deploy again. The online menus come back by themselves.
4. Invites already use OpenGame's invite link when the game runs there.

**Names:** each player's name shows in the lobby roster, the Tab standings, the event
feed ("Marlow fitted outer shard 2/3") and over a rival while you aim at them. There is
no permanent name tag above each figurine.

## Rules OpenGame checks, and where the game stands

| Rule | Status |
| --- | --- |
| `index.html` at the root of the build output | Yes, `dist/client/index.html` |
| First frame without a network | Yes. All assets ship in the build. |
| No accounts, email, payments, ads or tracking | None |
| Calls to other hosts | None, unless a room server is configured |
| Third-party licenses | `THIRD-PARTY-LICENSES.txt` ships in the build |

## Steps to upload (creator's go-ahead needed)

```bash
cd "/Volumes/SSD1TB/Glass Bluff/Unified"
opengame deploy . --json             # private preview only
opengame status --watch --json
```

Play the private preview, then enter the jam on the deploy's page, or with
`opengame publish --track party-social-sandbox --models <keys>`.

## Not checked

- Frame rate on an ordinary laptop. No measurement exists.
- A full race played by a person. Bot timing comes from bots racing each other.
- The title screen on a tall, phone-shaped window.
