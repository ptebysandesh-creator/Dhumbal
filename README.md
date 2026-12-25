# Dhumbal
Stack: vanilla JS + PWA, Node.js, Express, Socket.IO. `game.js` (rules), `bots.js`, `server.js`, `public/`.

## Rules
- 2–6 players, 5 cards each, no jokers. A=1, J/Q/K=10.
- Turn: draw (deck or top of discard), then discard one card, a same-rank set, or a same-suit run of 3+ (ace low). You can’t throw back just the card you took.
- Show at the start of your turn with 5 points or less.
- Strictly lowest caller scores 0; others add their hand.
- Tie or lower hand: caller adds hand + 30, the lowest other player(s) add 0, the rest add their hand.
- Out at 100 or more. Last one left wins; if all cross together, lowest score wins (ties share).
- A disconnected player is auto-played after 30 seconds per action and can rejoin from the same browser.

## Run
Node 18+: `npm install`, `npm test`, `npm start`, open http://localhost:3000

## Deploy (Render)
1. Push this folder to a GitHub repository.
2. On render.com: New > Web Service, pick the repo.
3. Build command `npm install`, start command `npm start`.
4. Share the HTTPS link. Android: Chrome menu > Add to Home screen. iPhone: Safari > Share > Add to Home Screen.

Rooms live in memory: run one instance; a restart ends active games. Free hosts may sleep when idle.

## Testing checklist
- Rules: valid and invalid sets/runs; Show blocked above 5; tie penalty; elimination at 100.
- Sync: two phones join by code; turns and piles match; refresh rejoins; host leaving passes host on.
- Bots: each level finishes a game; mix levels; fill to 6 seats.
- Mobile: 360px width, safe areas, large taps, home-screen install on Android and iPhone.
