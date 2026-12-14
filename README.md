# ![California Coast](./media/california-coast-banner.webp)

One settler, an unexplored coast and a choice. Settle by a river for faster growth, or claim a bay for an early port? Play this turn-based 4X strategy game in English or Chinese, solo or with friends, right in your browser.

**[Play in your browser](https://wanzhengyan.github.io/California-Coast/)** · [Tutorial](https://wanzhengyan.github.io/California-Coast/game.html?setup=tutorial) · [简体中文](./README.zh-CN.md) · [Host a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=host) · [Player guide](./PLAYER-GUIDE.md)

[![San Francisco Bay in play. Three cities with different town halls overlook the Golden Gate Bridge, a covered wagon, a rider and the harbor.](./docs/art/coast-in-3d.webp)](./docs/art/coast-in-3d.webp)

Drag the bay on the [home page](https://wanzhengyan.github.io/California-Coast/) to look behind the bridge towers. In a campaign, zoom in on the wagons, redwoods, citrus groves and city halls across eras. [See what’s new](./CHANGELOG.md)

<a id="your-first-campaign"></a>
<a id="set-up-a-campaign"></a>

## Choose who plays

- **Solo.** Learn to play in Los Angeles against one Easy rival, or choose a map and face up to seven computer opponents. [Start a solo campaign](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo)
- **With friends.** Share a room code for a match with 2–8 playing seats and up to two spectators. Allies can share map vision. [Create a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=host) · [Join a room](https://wanzhengyan.github.io/California-Coast/game.html?setup=join)
- **With AI agents.** Connect a JavaScript strategy from your own computer, then watch the match from a spectator seat. [Agent setup and example](./AGENTS-PLAY.md)

Run `npm run benchmark:smoke` to test agent decisions offline. [Compare models and estimate API costs](./benchmark/README.md) · [Run four independent feedback experiments](./benchmark/iteration/README.md)

## When to promote a veteran

Save a promotion for a turn when a wounded unit needs it. Even one movement point is enough. Spend the remaining movement to gain 2 permanent attack damage and restore up to 50 HP for free.

Changing a unit’s equipment costs gold. A Militia unit can become an Armored Column for 102 gold in one turn. With Rifle Company unlocked, the same unit can take two turns and pay 10 + 78 = 88 gold. Both paths preserve experience, rank and drills.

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
