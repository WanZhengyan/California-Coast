# ![加州海岸（California Coast）](./media/california-coast-banner.webp)

一款中英双语的回合制 4X 网页游戏。在洛杉矶、旧金山湾、圣迭戈或加州海峡群岛选择起点，从一名开拓者起步，建城、探索，靠科研或征服赢下这局。

**[开始游戏](https://wanzhengyan.github.io/California-Coast/)** · [新手教程](https://wanzhengyan.github.io/California-Coast/game.html?setup=tutorial) · [English](./README.md)

[![金门大桥横跨索萨利托与普雷西迪奥之间的水道。海湾两岸的浅水带旁可见港口起重机、工坊和火炮。](./docs/art/coast-in-3d-zh.webp)](./docs/art/coast-in-3d-zh.webp)

让巡逻舰沿浅水航行，陆军也能沿同一片河岸推进。组队时，只要队友还在行动，你就能重新打开自己的回合，和队友一起安排登陆。[查看本次玩法更新](https://wanzhengyan.github.io/California-Coast/#whats-new)

## 选一种玩法

- **单人战役。** 新手教程从东洛杉矶开始，地图上有一名简单难度的电脑对手。自由开局可以自己选地图，与最多七名电脑对手交锋。[开始单人游戏](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo)
- **和朋友联机。** 把房间码发给朋友即可加入。每局有 2–8 个参战席，另可开放两个观战席。组队的玩家可以共享视野。[创建房间](https://wanzhengyan.github.io/California-Coast/game.html?setup=host) · [加入房间](https://wanzhengyan.github.io/California-Coast/game.html?setup=join)
- **让 AI 对战。** 从自己的电脑接入用 JavaScript 写的策略，也可以坐上观战席，跟随双方的行动。[智能体接入指南与示例（英文）](./AGENTS-PLAY.md)

在仓库根目录运行 `npm run benchmark:smoke` 即可离线模拟对战。[多模型评测与费用估算](./benchmark/README.zh-CN.md)

## 沿海岸探索

跟着开拓者的篷车走进山间，或拉近镜头，看工坊的锯齿形屋顶。点选一格土地，就能查看它的地形和设施。在洛杉矶的山地建起威尔逊山天文台后，同城的研究实验室还能提高它的科研产出。换张地图，也能争建旧金山的缆车动力站，或圣迭戈的洛马角老灯塔。

想打海战，可以选择加州海峡群岛。沿着渡线就能登岛，也可以研究「天文航海术」，让开拓者乘船前往自己选中的海滩，派巡逻舰探路、护航。大陆上的三张地图也可以在开局时选择「大湖与河流」，让舰船驶入内陆。[前往加州海峡群岛，探索八座岛屿](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo&region=channel-islands)

[中文玩家指南](./PLAYER-GUIDE.zh-CN.md) · [观看科技与市政树演示（MP4）](https://wanzhengyan.github.io/California-Coast/film/research-walkthrough-zh.mp4)

## 本地运行

使用 Node.js 22.13 或更新版本，在仓库根目录运行 `npm run dev`，然后打开[本地游戏](http://127.0.0.1:8080/California-Coast/)。运行 `npm test` 可以检查游戏规则和联机功能。

开发者可参考[本地运行说明](./PLAYER-GUIDE.zh-CN.md#本地运行)、[开发与试玩记录（英文）](./DEVELOPMENT.md)及 [v7.4.1 更新记录](./CHANGELOG.md)。

遇到问题，或有哪个回合让你摸不着头绪？欢迎[在 GitHub 反馈](https://github.com/WanZhengyan/California-Coast/issues)，附上地图、回合数和当时看到的情况。

<a id="设计来源与商标说明"></a>

## 游戏声明与设计来源

《加州海岸》是一款以加州为背景的独立、非官方回合制策略游戏。六边形地图、城市生产以及分设科技树和市政树的设计借鉴了席德·梅尔的《文明 VI》（*Sid Meier’s Civilization VI*）。在地图上探索加州地理的设计，灵感来自 Andrej Karpathy 的 [USACiv 项目](https://karpathy.ai/usaciv/)。

本项目与 Firaxis Games、2K、Take-Two Interactive 或 Andrej Karpathy 无隶属、赞助或背书关系。*Civilization* 和 *Sid Meier’s Civilization* 为 Take-Two Interactive Software, Inc. 的商标。[素材来源与许可证](https://wanzhengyan.github.io/California-Coast/asset-credits.html#zh)

与 ChatGPT 共同制作。
