# California Coast 多模型 Agent 评测

[English](./README.md) · [游戏首页](../README.zh-CN.md) · [房间 Agent 接口](../AGENTS-PLAY.md)

在本地用游戏引擎比较 GPT、Claude、Gemini、DeepSeek 的决策和费用。下列命令全部离线，不需要 API Key、npm 依赖或游戏服务器。

要让四个模型各自组织 100 个 Agent 对战和投票，见[自主迭代实验](./iteration/README.zh-CN.md)。运行 `npm run iteration:smoke` 可离线检查投票、独立改版和回退。

## 用 VS Code 跑第一局

安装 Node.js 22.13 或更高版本。在 VS Code 打开 California-Coast 仓库根目录，选择 **终端 → 新建终端**。

```sh
node --version
npm run benchmark:estimate
npm run benchmark:test
npm run benchmark:smoke
```

也可以选择 **文件 → 从文件打开工作区**，打开 [California-Coast.code-workspace](./California-Coast.code-workspace)，按 F5 调试两席对战，或从 **终端 → 运行任务** 选择离线任务。

- `benchmark:estimate` 计算三条路线的预计费用。直接执行 `npm run benchmark` 只估算原生 API。
- `benchmark:test` 测试三条路线和四类模型的请求、费用、统计、重放及本地房间对接。测试使用模拟 HTTP 响应。
- `benchmark:smoke` 使用种子 417003，四个席位轮换，三种路线各四局，共 12 局。采用最多 30 回合的旧版计分规则，每席每 37 次尝试注入一个越界编号来测试重试。
- `npm run benchmark:mock` 跑 16 局标准模式，使用 4 个固定种子和原生价格表，耗时通常更长。

**模拟对战的所有模型标签均使用同一个内置策略。** 胜率用于检查席位轮换和计分。真实模型的能力、延迟和账单需要另行实测。

默认输出到仓库根目录下的 `benchmark-runs/`，每次新建一个目录。浏览器打开 `budget.html` 可调整预算。用 VS Code 查看 `report.md`，用 Excel 查看 `summary.csv`。要复现具体对局，可按下面的例子指定一个新目录。

```sh
npm run benchmark -- mock --models gpt,claude --seeds 417003 --rules civic --out benchmark-runs/trial
npm run benchmark -- replay benchmark-runs/trial
npm run benchmark -- --help
```

重放逐条提交已记录的动作，核对轮次、席位、初始与最终状态哈希、得分及胜者。它不会重新请求模型。默认输出目录已加入 Git 忽略列表。

## 先算费用

```sh
npm run benchmark -- estimate --routes all --seeds 417003 --rounds 2 --turn-limit 6
npm run benchmark -- estimate --routes all --expected-rounds 60 --calls-per-turn 12 --input 1200 --output 16
```

第一种方案共 12 局、每局 2 回合，预计合计约 0.123 美元，适合检查接入。两回合通常不足以判定胜负。

第二种方案按每条路线 16 局、每局 60 回合、每席每回合 12 次请求、每次输入 1,200 和输出 16 个 Token 估算。共 138,240 次请求，按 [2026-12-14 的价格](./models.json) 合计约 **29.51 美元**。若每次调用耗时 1 秒，串行执行约需 38.4 小时。

| 接入方式 | 预计费用 | 配置说明 |
| --- | ---: | --- |
| `native` | $11.05 | 厂商原生接口，分别读取所选模型的 `OPENAI_API_KEY`、`ANTHROPIC_API_KEY`、`GEMINI_API_KEY`、`DEEPSEEK_API_KEY`。 |
| `litellm` | $11.05 | 使用 [LiteLLM 代理配置示例](./litellm.example.yaml)。`LITELLM_BASE_URL` 默认值为 `http://127.0.0.1:4000/v1`，远程代理要使用 HTTPS 和 `LITELLM_API_KEY`。 |
| `openrouter` | $7.41 | 读取 `OPENROUTER_API_KEY`。费用包含当时 DeepSeek 的折扣，需要检查实际服务商和版本。 |

每次费用按输入、输出 Token 分别乘相应的每百万单价，相加再除以一百万。模拟输入用 UTF-8 字节数除以 3 向上取整再加 12，输出用字节数除以 3 向上取整。模拟完成后的报告还会按同一批决策量重新估算三条路线。LiteLLM 按上游定价，不含主机费用。缓存、推理、折扣、真实对局长度都会影响账单。`heavyUSD` 假设用满回合、尝试次数及输出额度，仍按设定的输入长度计算。

## 设计和指标

- **动作**。复用 [游戏规则](../docs/rules.js) 和异步 `chooseAction(view, context)`。当前席位只拿自己的私有视图。模型从最多 16 个经过洗牌的候选中返回如 `{"id":0}` 的编号，最后由引擎验证。因此评测主要衡量候选动作选择能力。单机每次执行一个动作。房间客户端可加载 [本地对照策略](./strategy.mjs)。
- **公平性**。同一种子固定地图、文明、出生点和先手。每席从一个开拓者起步，每个模型依次坐遍所有席位。建议加入 `--shuffle-seats`，先按种子打乱对手顺序再轮换。每局的所有模型共用一条路线，切换路线也会改变对手的决策。固定种子无法保证线上模型每次回复相同。
- **合法动作率**。引擎接受次数除以全部尝试，计入错误、拒绝和重试。连续失败两次或达到每席每回合上限后，先解决必要的占领决定，再强制结束回合。强制操作单独统计。
- **胜率**。按路线只纳入所有轮换都已正常结束的种子。独胜数除以纳入的局数，共享胜利单列且保留在分母。标准模式按科技或征服判胜，默认到 120 回合截尾，不给未完成的对局指定赢家。截尾较多时要一并看完成率。
- **置信区间**。每个种子内先平均各轮换的独胜指示量。将 B 个种子视为独立抽样时，95% Hoeffding 区间半径为 `sqrt(log(40)/(2B))`，截到 [0,1]。配对比较只用共同的完整种子，取左减右，区间半径加倍。另提供 4,000 次按整个种子重采样的 bootstrap 区间，合法率每次重新计算分子与分母。只有一个种子时不报告 bootstrap 区间。固定少量地图上的结果只宜作为描述性统计。
- **核对记录**。`manifest.json` 和 `status.json` 保存配置、版本信息、实际请求数及停止原因。`actions.jsonl` 和 `games.jsonl` 记录每次决策和对局。`summary.json` 提供配对差与费用明细。`combinedUSD` 逐次优先使用服务商或代理返回的费用，缺失时按目录估算。另检查 `reportedCount`、`unknownUsage`、`unknownCost`。

## 可选的在线接入

如需在线实验，先核对模型 ID、费率、代理映射与推理参数。密钥只放在进程环境中。只有显式选择 `live`，并同时设置 `--allow-paid`、正数 `--budget-usd` 和正整数 `--max-calls` 才会请求模型。额度覆盖整次运行的所有路线。预测超过额度时拒绝启动。运行中遇到请求错误、缺失用量或预算不足时停止。程序只能估算费用，有严格预算时还要设置供应商侧限额。
