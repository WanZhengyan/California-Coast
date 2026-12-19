# ![加州海岸（California Coast）](./media/california-coast-banner.webp)

**[开始游戏](https://wanzhengyan.github.io/California-Coast/?lang=zh-CN)** · [新手教程](https://wanzhengyan.github.io/California-Coast/game.html?setup=tutorial&lang=zh-CN) · [玩家指南](./PLAYER-GUIDE.zh-CN.md) · [更新日志](./CHANGELOG.md) · [English](./README.md)

《加州海岸》是一款中英双语的回合制 4X 策略游戏，打开浏览器就能玩。带着一名开拓者，从洛杉矶、旧金山湾、圣迭戈或加州海峡群岛出发。沿海岸探索、建城，靠科研或征服赢得胜利。

你可以[单人挑战电脑](https://wanzhengyan.github.io/California-Coast/game.html?setup=solo&lang=zh-CN)，也可以[创建房间](https://wanzhengyan.github.io/California-Coast/game.html?setup=host&lang=zh-CN)或[输入房间码加入](https://wanzhengyan.github.io/California-Coast/game.html?setup=join&lang=zh-CN)。每个房间支持 2–8 人参战，最多 2 人观战。你也可以[用 JavaScript 写一个智能体](./AGENTS-PLAY.md)，看它和其他玩家对战。

[![金门大桥横跨海峡，左下角的小地图标出了镜头所在的位置。](./docs/art/coast-in-3d-zh.webp)](./docs/art/coast-in-3d-zh.webp)

*旧金山湾 3D 地图。* 拉近镜头，能看到浪花拍岸、树梢随风摇动、云影掠过山坡。点击或拖动左下角的小地图就能移动镜头。手机上点指南针即可展开小地图。

## 本地运行

需要 Node.js 22.13 或更新版本。游戏和本地服务器都不需要安装第三方 npm 包。

```sh
git clone https://github.com/WanZhengyan/California-Coast.git
cd California-Coast
npm run dev
```

打开[本地游戏](http://127.0.0.1:8080/California-Coast/?lang=zh-CN)。想在一台电脑上测试联机，可以先创建房间，再用浏览器的隐私窗口加入。

## 用 Node.js 模拟第一步

浏览器和联机服务器共用一套[游戏引擎](./docs/rules.js)。在仓库根目录运行 `node`，粘贴下面的代码，就能直接模拟电脑在旧金山湾的第一步。

```js
const { createGame, chooseBotAction, applyAction } = await import('./docs/rules.js')
const players = [{ name: 'Ada' }, { name: 'Grace' }]
const game = createGame(players, 'sf', { seed: 42 })
const action = chooseBotAction(game)
const next = applyAction(game, game.turn, action)
console.log(action.type, next.cities[0].name)
```

输出中的 `found` 表示建城。随机种子为 42 时，电脑会选在阿拉米达岸边。把 `'sf'` 换成 `'la'`，看看它在洛杉矶会选哪里。

## 参与开发

- [地图渲染](./docs/atlas.js) · [游戏界面](./docs/hud.js) · [联机房间](./lib/room-service.js)
- `npm test` 运行测试。`npm run playtest` 将 18 个固定开局各跑两遍，检查结果能否复现。
- `npm run benchmark:smoke` 用模拟智能体离线运行[智能体评测](./benchmark/README.zh-CN.md)，无需 API 密钥。

[开发记录](./DEVELOPMENT.md) · [发布网站](./PLAYER-GUIDE.md#publish-an-update) · [部署联机服务](./PLAYER-GUIDE.md#host-your-own-room-service)

遇到问题，欢迎[提交 Issue](https://github.com/WanZhengyan/California-Coast/issues)，请附上地图、回合数和复现步骤。

<a id="设计来源与商标说明"></a>
<a id="游戏声明与设计来源"></a>

## 致谢与声明

《加州海岸》是一款与 ChatGPT 共同制作的独立、非官方游戏。六边形地图、城市生产、科技树和市政树的设计借鉴了席德·梅尔的《文明 VI》（*Sid Meier’s Civilization VI*）。在游戏中探索真实地理的想法来自 Andrej Karpathy 的 [USACiv](https://karpathy.ai/usaciv/)。

本项目与 Firaxis Games、2K、Take-Two Interactive 或 Andrej Karpathy 无隶属、赞助或背书关系。*Civilization* 和 *Sid Meier’s Civilization* 为 Take-Two Interactive Software, Inc. 的商标。[素材来源与许可证](https://wanzhengyan.github.io/California-Coast/asset-credits.html#zh)
