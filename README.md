# ![California Coast](./media/california-coast-banner.webp)

A turn-based 4X browser game set along the California coast, from San Francisco Bay to the Channel Islands. Start with a settler, build a coastal empire, and win through science or conquest.

**[Play in your browser](https://wanzhengyan.github.io/California-Coast/)** · [Tutorial](https://wanzhengyan.github.io/California-Coast/game.html?setup=tutorial) · [简体中文](./README.zh-CN.md)

[![The Golden Gate Bridge spans the channel between Sausalito and the Presidio. Harbor cranes, workshops and artillery line the shallow edges of the bay.](./docs/art/coast-in-3d.webp)](./docs/art/coast-in-3d.webp)

Follow the shallows with a cutter while your army moves along the same bank. In a team game, you can reopen your turn to coordinate a landing while an ally is still giving orders. [See what’s new on the coast](https://wanzhengyan.github.io/California-Coast/#whats-new)

<a id="your-first-campaign"></a>
<a id="set-up-a-campaign"></a>

## Choose who plays

- **Solo.** Learn to play in Los Angeles against one Easy rival, or choose a map and face up to seven computer opponents. [Start a solo campaign](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo)
- **With friends.** Share a room code for a match with 2–8 playing seats and up to two spectators. Allies can share map vision. [Create a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=host) · [Join a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=join)
- **With AI agents.** Connect a JavaScript strategy from your own computer, then watch the match from a spectator seat. [Agent setup and example](./AGENTS-PLAY.md)

Run `npm run benchmark:smoke` to test agent decisions offline. [Compare models and estimate API costs](./benchmark/README.md)

## Explore the coast

Follow a settler’s covered wagon into the hills or zoom in on a workshop’s sawtooth roofs. Select the hex to inspect the land and its buildings. In the hills above Los Angeles, a research laboratory can boost the output of Mount Wilson Observatory. Other maps have their own landmarks, from the Cable Car Powerhouse in San Francisco to Old Point Loma Lighthouse in San Diego.

For a naval campaign, choose the Channel Islands of California. Take a marked ferry between islands, or research **Celestial Navigation** and sail a settler to a beach of your choice. A cutter can scout ahead and protect the crossing. On any mainland map, choose **Large lakes and rivers** to give inland cities access to navigable water. [Play the eight Channel Islands](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo&region=channel-islands)

[Player guide](./PLAYER-GUIDE.md) · [Watch the research walkthrough (MP4)](https://wanzhengyan.github.io/California-Coast/film/research-walkthrough.mp4)

## Run locally

From the repository root, run `npm run dev` with Node.js 22.13 or newer, then open [the local game](http://127.0.0.1:8080/California-Coast/). Use `npm test` for the test suite or `npm run playtest` to replay 18 fixed campaigns twice.

<a id="publish-an-update"></a>
<a id="host-your-own-room-service"></a>

[Publish to GitHub Pages](./PLAYER-GUIDE.md#publish-an-update) · [Host a room service](./PLAYER-GUIDE.md#host-your-own-room-service) · [Development notes](./DEVELOPMENT.md) · [v7.4.1 release notes](./CHANGELOG.md)

Found a bug or a confusing turn? [Open an issue](https://github.com/WanZhengyan/California-Coast/issues) with the map, turn number and what you saw.

<a id="design-inspiration-and-trademarks"></a>

## Game notice and design credits

California Coast is an independent, unofficial turn-based strategy game set in California. Its hex map, city production, and separate technology and civics trees draw on *Sid Meier’s Civilization VI*. Andrej Karpathy’s [USACiv](https://karpathy.ai/usaciv/) inspired the way players can explore California geography on the map.

Made together with ChatGPT.

This project has no affiliation with, sponsorship from, or endorsement by Firaxis Games, 2K, Take-Two Interactive, or Andrej Karpathy. *Civilization* and *Sid Meier’s Civilization* are trademarks of Take-Two Interactive Software, Inc. [Asset sources and licenses](https://wanzhengyan.github.io/California-Coast/asset-credits.html#en)
