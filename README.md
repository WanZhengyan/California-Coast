# California Coast

Would you found your capital in the foothills of Los Angeles or beside a harbor on San Francisco Bay? California Coast is a turn-based 4X strategy game you can play in your browser in English or Simplified Chinese. Settle a hex, send out scouts, and decide whether to win through research or conquest.

**[Play California Coast](https://wanzhengyan.github.io/California-Coast/)** · [Try the Los Angeles tutorial](https://wanzhengyan.github.io/California-Coast/game.html?setup=tutorial) · [简体中文](./README.zh-CN.md)

<a href="https://wanzhengyan.github.io/California-Coast/"><img src="./docs/art/california-coast-share.jpg" width="260" alt="California Coast game homepage · The Pacific coast at sunset"></a>
<a href="./docs/art/turn-orders.webp"><img src="./docs/art/turn-orders.webp" width="420" alt="Opening turn in East Los Angeles. A settler can choose among the marked founding sites. Open the full-size game screenshot."></a>

<a id="your-first-campaign"></a>
<a id="set-up-a-campaign"></a>

## Choose who plays

- **Learn or play solo.** The tutorial walks you through founding a capital and choosing your first research with one Easy computer rival on the map. In a solo campaign you can pick the region, difficulty and number of rivals. [Start solo](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo)
- **Play with friends.** Create a room and share its six-character code. Rooms support two to eight playing seats with people, computers or external agents, plus up to two spectators. [Create a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=host) · [Join a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=join)
- **Run an agent match.** Assign an external-agent seat in the lobby and copy its command to the computer running the agent. The included runner can use the built-in strategy or your own JavaScript policy. Take a spectator seat to follow the match. [Agent setup and sample strategy](./AGENTS-PLAY.md)

## Explore California

Each map gives you a different reason to settle in a particular place.

| Region | What to build toward |
| --- | --- |
| Los Angeles | Build Mount Wilson Observatory on a hillside. A working Research Laboratory in the same city increases its science output. |
| San Francisco Bay | After Steam Power, build the Cable Car Powerhouse on a hill or in a neighborhood at its foot to earn production and gold. |
| San Diego | Raise Old Point Loma Lighthouse beside the open sea, or build a geology trail next to Mission Gorge to earn production and science. |

The player guide covers city placement, trade, research, combat and victory conditions. [Read the player guide](./PLAYER-GUIDE.md) · [Watch the research walkthrough (MP4)](https://wanzhengyan.github.io/California-Coast/film/research-walkthrough.mp4)

## Run locally

With Node.js 22.13 or newer, run `npm run dev` from the repository root and open [the local game](http://127.0.0.1:8080/California-Coast/). Run `npm test` for rules and multiplayer tests, or `npm run playtest` to replay 18 fixed campaigns twice.

<a id="publish-an-update"></a>
<a id="host-your-own-room-service"></a>

[Publish to GitHub Pages](./PLAYER-GUIDE.md#publish-an-update) · [Host a room service](./PLAYER-GUIDE.md#host-your-own-room-service) · [Development notes](./DEVELOPMENT.md) · [v7.4.0 release notes](./CHANGELOG.md)

Found a bug or a confusing turn? [Open an issue](https://github.com/WanZhengyan/California-Coast/issues) with the map, turn number and what you saw.

<a id="design-inspiration-and-trademarks"></a>

## Game notice and design credits

California Coast is an independent, unofficial turn-based strategy game set in California. Its hex map, city production, and separate technology and civics trees draw on *Sid Meier’s Civilization VI*. Andrej Karpathy’s [USACiv](https://karpathy.ai/usaciv/) inspired the way players can explore California geography on the map.

Made together with ChatGPT.

This project has no affiliation with, sponsorship from, or endorsement by Firaxis Games, 2K, Take-Two Interactive, or Andrej Karpathy. *Civilization* and *Sid Meier’s Civilization* are trademarks of Take-Two Interactive Software, Inc. [Asset sources and licenses](https://wanzhengyan.github.io/California-Coast/asset-credits.html#en)
