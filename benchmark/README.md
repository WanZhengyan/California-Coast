# California Coast agent benchmark

[中文说明](./README.zh-CN.md) · [Room agent interface](../AGENTS-PLAY.md)

Run the game engine locally to compare GPT, Claude, Gemini and DeepSeek across native APIs, LiteLLM Proxy and OpenRouter. **All commands below are offline and cost $0.** No API keys, npm dependencies or room server are needed.

To improve the game with four separate 100-agent cohorts, use the [feedback and developer experiment](./iteration/README.md). Run `npm run iteration:smoke` offline to test voting, independent builds and rollback.

## Start in VS Code

Install Node.js 22.13 or newer. Open the repository root in VS Code and select **Terminal → New Terminal**.

```sh
node --version
npm run benchmark:estimate
npm run benchmark:test
npm run benchmark:smoke
```

For a debugger and offline tasks, open [the VS Code workspace](./California-Coast.code-workspace) with **File → Open Workspace from File**. Press F5 to run two agents or choose **Terminal → Run Task**.

The smoke test runs 12 games under the 30-round legacy civic rules. It uses one seed, four seat rotations and three route labels. Each seat submits an invalid choice every 37 attempts to exercise the retry path. For 16 standard games with four seeds and the native price list, run `npm run benchmark:mock`.

**Mock results test the harness.** All labels use the same local governor. The adapter tests supply fake HTTP responses. Neither test establishes live model strength, latency or charges.

To run a smaller experiment and verify its log, choose a fresh output directory.

```sh
npm run benchmark -- mock --models gpt,claude --seeds 417003 --rules civic --out benchmark-runs/trial
npm run benchmark -- replay benchmark-runs/trial
npm run benchmark -- --help
```

Replay applies logged orders and checks state hashes and winners. The default output directory is a new folder under `benchmark-runs/`. Open `budget.html` locally to adjust the forecast or inspect `summary.csv` and `summary.json`. The run also includes a Markdown report, a manifest, stop status, and game and action logs in JSON Lines format.

## Estimate costs first

`npm run benchmark` estimates the native route. Customize the assumptions before selecting a schedule.

```sh
npm run benchmark -- estimate --routes all --seeds 417003 --rounds 2 --turn-limit 6
npm run benchmark -- estimate --routes all --expected-rounds 60 --calls-per-turn 12 --input 1200 --output 16
```

The second estimate covers 16 games per route and 138,240 requests in total. With the [2026-12-14 price snapshot](./models.json), that comes to about **$29.51** across all three routes. The heavy scenario keeps the same input length and fills every turn and output allowance. Actual costs depend on tokenization, reasoning, caching, routing and discounts. Mock token counts approximate text length.

| Route | Estimated USD | Optional live configuration |
| --- | ---: | --- |
| `native` | 11.05 | Set the selected vendors' `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` or `DEEPSEEK_API_KEY`. |
| `litellm` | 11.05 | Configure [proxy aliases](./litellm.example.yaml). `LITELLM_BASE_URL` defaults to `http://127.0.0.1:4000/v1`. Remote proxies require HTTPS and `LITELLM_API_KEY`. |
| `openrouter` | 7.41 | Set `OPENROUTER_API_KEY`. Check the resolved provider and model. The estimate includes a DeepSeek discount. |

LiteLLM assumes the configured upstream prices and excludes hosting. Review model IDs and rates before spending. Keep keys in the process environment. Only `live` mode can contact providers. It requires `--allow-paid`, a positive `--budget-usd` and an integer `--max-calls` for the entire run. The runner rejects forecasts above either limit and stops on provider errors or missing usage. Set provider-side spending limits for billing protection.

## Interpret the comparison

- **Decisions.** The runner calls async `chooseAction(view, context)` on a private seat view. The model chooses one of up to 16 shuffled options by returning JSON such as `{"id":0}`. The engine validates the order. This measures choice among proposed actions and excludes free-form planning over the full action space.
- **Fairness.** Each seed fixes the map, factions, starts and initiative. Each model starts with one settler and plays each seat once. Add `--shuffle-seats` to vary neighboring opponents across seeds before rotating. All seats in a game use the same route, so changing routes also changes how opponents respond. Fixed seeds cannot ensure identical live replies.
- **Legality.** Divide accepted orders by all attempts, including invalid answers, rejections, errors and retries. Forced actions after two consecutive failures or the turn limit count separately.
- **Wins.** Count sole wins over complete rotations for each route. Shared victories stay in the denominator. A standard game ends by science or conquest. The default 120-round cutoff leaves unfinished games without a winner. Check completion rates because excluding incomplete seeds can favor shorter games.
- **Uncertainty.** The 95% Hoeffding intervals treat seeds as independent draws. Paired differences use common completed seeds. JSON also includes bootstrap intervals from 4,000 whole-seed resamples. With few fixed seeds, treat results as descriptive.
- **Accounting.** `combinedUSD` uses each reported cost when available and falls back to the catalog estimate. Check `reportedCount`, `unknownUsage` and `unknownCost` before comparing totals.
