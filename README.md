# ![California Coast](./media/california-coast-banner.webp)

**[Play](https://wanzhengyan.github.io/California-Coast/?lang=en)** · [Tutorial](https://wanzhengyan.github.io/California-Coast/game.html?setup=tutorial&lang=en) · [Player guide](./PLAYER-GUIDE.md) · [Changelog](./CHANGELOG.md) · [简体中文](./README.zh-CN.md)

California Coast is a turn-based 4X strategy game for the browser, available in English and Chinese. Start with one settler in Los Angeles, San Francisco Bay, San Diego or the Channel Islands. Build cities, explore the coast and win through science or conquest.

<a id="your-first-campaign"></a>
<a id="set-up-a-campaign"></a>

[Play solo](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo&lang=en) against the computer, [host a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=host&lang=en) or [join with a code](https://wanzhengyan.github.io/California-Coast/game.html?setup=join&lang=en). A room seats 2–8 players and up to two spectators. You can also [write a JavaScript agent](./AGENTS-PLAY.md) and watch it play.

[![The Golden Gate Bridge at the entrance to San Francisco Bay. The minimap in the lower left outlines the area in view.](./docs/art/coast-in-3d.webp)](./docs/art/coast-in-3d.webp)

*San Francisco Bay in 3D.* Zoom in to watch waves break along the shore, trees sway and cloud shadows drift over the hills. Click or drag the minimap in the lower left to move the camera. On a phone, tap the compass to open it.

## Run locally

You need Node.js 22.13 or newer. The game and local server use no third-party npm packages.

```sh
git clone https://github.com/WanZhengyan/California-Coast.git
cd California-Coast
npm run dev
```

Open [the local game](http://127.0.0.1:8080/California-Coast/?lang=en). To try multiplayer on one machine, create a room and join it from a private window.

## Play one move in Node.js

The browser and room server share the same [game engine](./docs/rules.js). To try it without a browser, run `node` in the repository root and paste this example.

```js
const { createGame, chooseBotAction, applyAction } = await import('./docs/rules.js')
const players = [{ name: 'Ada' }, { name: 'Grace' }]
const game = createGame(players, 'sf', { seed: 42 })
const action = chooseBotAction(game)
const next = applyAction(game, game.turn, action)
console.log(action.type, next.cities[0].name)
```

The first action is `found`. With seed 42, the computer settles on the Alameda shore. Try `'la'` in place of `'sf'` to see where it settles in Los Angeles.

## Working on the game

- [Map renderer](./docs/atlas.js) · [Game interface](./docs/hud.js) · [Multiplayer rooms](./lib/room-service.js)
- `npm test` runs the test suite. `npm run playtest` replays 18 fixed campaigns twice to check reproducibility.
- `npm run benchmark:smoke` runs the [agent benchmark](./benchmark/README.md) offline with mock agents. No API keys are needed.

<a id="publish-an-update"></a>
<a id="host-your-own-room-service"></a>

[Development notes](./DEVELOPMENT.md) · [Publish the website](./PLAYER-GUIDE.md#publish-an-update) · [Host a room service](./PLAYER-GUIDE.md#host-your-own-room-service)

[Report a bug](https://github.com/WanZhengyan/California-Coast/issues) with the map, turn number and steps to reproduce it.

<a id="design-inspiration-and-trademarks"></a>
<a id="game-notice-and-design-credits"></a>

## Credits

California Coast is an independent, unofficial game made with ChatGPT. *Sid Meier’s Civilization VI* inspired the hex map, city production and research trees. Andrej Karpathy’s [USACiv](https://karpathy.ai/usaciv/) inspired the idea of exploring real places through play.

This project has no affiliation with, sponsorship from, or endorsement by Firaxis Games, 2K, Take-Two Interactive, or Andrej Karpathy. *Civilization* and *Sid Meier’s Civilization* are trademarks of Take-Two Interactive Software, Inc. [Asset sources and licenses](https://wanzhengyan.github.io/California-Coast/asset-credits.html#en)
