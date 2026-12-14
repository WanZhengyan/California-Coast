# ![加州海岸（California Coast）](./media/california-coast-banner.webp)

一名开拓者，一段尚未探明的加州海岸。你会在河边建城，还是抢先占住通向太平洋的海湾？这款中英双语的回合制 4X 策略游戏支持浏览器单人、联机和 AI 观战。

**[开始游戏](https://wanzhengyan.github.io/California-Coast/)** · [新手教程](https://wanzhengyan.github.io/California-Coast/game.html?setup=tutorial) · [English](./README.md) · [创建房间](https://wanzhengyan.github.io/California-Coast/game.html?setup=host) · [玩家指南](./PLAYER-GUIDE.zh-CN.md)

[![旧金山湾实机画面。金门大桥横跨海峡，沿岸可见三个时代的市政厅、港口、篷车和骑兵。](./docs/art/coast-in-3d-zh.webp)](./docs/art/coast-in-3d-zh.webp)

在[官网](https://wanzhengyan.github.io/California-Coast/)拖动旧金山湾，绕到桥塔背后。进入战役后，拉近镜头，看看篷车、红杉林、橘园和各时代的市政厅。[查看玩法更新](./CHANGELOG.md)

## 选一种玩法

- **单人战役。** 新手教程从东洛杉矶开始，地图上有一名简单难度的电脑对手。自由开局可以自己选地图，与最多七名电脑对手交锋。[开始单人游戏](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo)
- **和朋友联机。** 把房间码发给朋友即可加入。每局有 2–8 个参战席，另可开放两个观战席。组队的玩家可以共享视野。[创建房间](https://wanzhengyan.github.io/California-Coast/game.html?setup=host) · [加入房间](https://wanzhengyan.github.io/California-Coast/game.html?setup=join)
- **让 AI 对战。** 从自己的电脑接入用 JavaScript 写的策略，也可以坐上观战席，跟随双方的行动。[智能体接入指南与示例（英文）](./AGENTS-PLAY.md)

在仓库根目录运行 `npm run benchmark:smoke` 即可离线模拟对战。[多模型评测与费用估算](./benchmark/README.zh-CN.md) · [四组 Agent 独立改版实验](./benchmark/iteration/README.zh-CN.md)

## 老兵如何成长

指挥一支受伤的民兵时，可以把晋升留到最需要治疗的回合。只剩 1 点移动力也能免费晋升，永久增加 2 点攻击伤害，恢复最多 50 点生命，随后本回合无法再移动。

换装另算金币。民兵直升装甲纵队需要 102 金。如果已经解锁步枪连，分两回合升级只需 10 + 78 = 88 金。两条路线都会保留经验、军衔和训练。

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
