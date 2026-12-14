# California Coast agent benchmark

[中文说明](./README.zh-CN.md) · [Room agent interface](../AGENTS-PLAY.md)

Run the game engine locally to compare GPT, Claude, Gemini and DeepSeek across native APIs, LiteLLM Proxy and OpenRouter. **All commands below are offline and cost $0.** No API keys, npm dependencies or room server are needed.

[Game iteration protocol](#game-iteration-protocol) · [English diagram](./game-iteration.svg) · [中文流程图](./game-iteration.zh-CN.svg) · 3 outcomes, 12 checks and 5 ablations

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

## Game iteration protocol

**With the developer and budget held fixed, which group produces and selects the most useful feedback?** The diagram shows a proposed study. Model names identify planned groups. The offline mock commands above test the benchmark and cannot establish a model ranking. The iteration simulator, ballots, candidate builds and results live outside this repository.

[Open the English diagram](./game-iteration.svg) · [查看中文大图](./game-iteration.zh-CN.svg)

![Four groups play, propose and vote separately. One developer builds four candidates for independent blind tests. The right column shows five ablations. The bottom shows three player outcomes and twelve design and technical checks.](./game-iteration.svg)

### From playtests to four candidates

1. **Play within groups.** GPT, Claude, Gemini and DeepSeek each have 100 agents. Form 50 pairs per group and play each opening twice with seats reversed. The four groups play 400 games in total. Match maps, seeds, pairing rules and initiative across groups. Preserve each seat’s fog of war.
2. **Propose one change per agent.** Describe the situation, the problem, a specific edit, the player outcome it should improve and a test for both benefits and side effects. Use the twelve checks below to identify issues. Separate observations from hypotheses.
3. **Cast five anonymous votes within the group.** Merge proposals only when their target, change and direction agree. Retain all coauthors. Hide authors and models and shuffle options for each voter. Each voter picks five distinct proposals and cannot vote for any they helped write. Rank by votes divided by eligible voters for each proposal. Break ties with a preset random seed. Each group elects its own Top 10.
4. **Use one developer model for four independent builds.** Start a fresh session from the same baseline for each anonymous shortlist. Fix the developer version, instructions, tools and budget. Record which changes were implemented, their scope, how to check them and why others were deferred. Selection only sends a proposal for review.
5. **Run independent blind tests against the original.** Freeze edits before testing. Use fresh testers and matched openings with held-out seeds. Hide build identities, authors and vote counts. Randomize A/B order and allow ties. For visual edits, also compare screenshots from the same seat, position and zoom. Keep the baseline if a critical check fails, a regression exceeds tolerance or evidence is insufficient. Never deploy automatically.

**Test first impressions and retention separately.** Randomly assign each first-time human player to just one build, either the original or a candidate. Match opening and device distributions across builds so people cannot carry experience from one version into another.

**Vision and budget.** Verify image support for the specific model version and interface. Native vision agents see only their own seat’s screenshots. In assisted conditions, one fixed visual model describes screenshots for all groups. It cannot choose actions, propose, vote or edit the game. Audit captions for omissions and errors. Report each group’s input mode. Differences in input mode can also affect the comparison. Cap requests and spending in advance, including play, image inputs, captions, proposals, voting, development, evaluation and retries.

### Three player outcomes

| Outcome | Player question | How to measure it |
| --- | --- | --- |
| Functionality | Can I understand and complete the task? | Ask players to select a city, queue production and end a turn. Report successes per attempt, time and blockers by task. |
| Entertainment | Were the decisions enjoyable? | Use the same post-play scale for human testers, such as 1–7. Ask for the most interesting trade-off and the most repetitive task. |
| Continue playing | Do I want to play again? Did I actually return? | Separate stated intent, voluntary starts of another game and day 1 and day 7 returns. For each day, count only first-time players with a full observation window in the denominator. Exclude required retests and agent games. |

### Twelve design and technical checks

Give each group the same checklist and rotate its order. Tag each suggestion with one primary dimension. Compare the mix of topics in initial suggestions, merged proposals, the Top 10 and implemented changes to see where concerns such as art or onboarding drop out. Report the three player outcomes separately so a total score cannot hide trade-offs.

| Area | Check | Reproducible test |
| --- | --- | --- |
| Presentation | Art and map clarity | At fixed zoom, time how long players take to find oranges, capitals and borders. Count errors and separately rate visual consistency in a blind review. |
| Presentation | 3D models and motion | Vary camera angle and distance. Measure unit recognition from silhouettes, occlusion and whether players can tell where a move began and ended. |
| Presentation | Audio and feedback | Ask whether an order took effect. Compare incorrect answers and repeated clicks with sound on and off. |
| Usability | UI and controls | Select a city and switch production in both languages at a 320 × 568 mobile viewport. Record missed taps, clipped text and completion time. |
| Usability | Accessibility | Enlarge text, mute sound or remove color cues. Check whether shapes and labels still identify factions and pending actions. |
| Usability | Onboarding | Ask first-time players to found a city unaided. Record success, time, help requests and where they got stuck. |
| Gameplay | Strategic depth | Try expansion and science openings on matched maps. Track which remain competitive and which trade-offs make players change plans. |
| Gameplay | Balance and fairness | Swap seats to assess initiative and spawn advantages. Define a deficit at a preset turn, then track how much trailing players close the gap and how often they win. |
| Gameplay | Pacing and progression | Measure gaps between key technology unlocks, consecutive turns without a meaningful choice and perceived waiting time. |
| Technical quality | Performance and stability | Use the same device and late-game save. Record 95th percentile frame time, turn duration, freezes and crashes. |
| Technical quality | Sync and reconnection | Disconnect on a specified turn. Measure reconnect success and recovery time. Compare visible state and order logs for the same turn before and after reconnecting. |
| Technical quality | Spectator camera | Replay the same route. Track abrupt camera jumps, time the target spends off screen and recovery time after rotating the device. |

A larger orange icon may help players find a resource faster while making a nearby unit harder to spot. Test both recognition tasks. Screenshots can establish legibility, and a narrowing deficit can show a change in match dynamics. Enjoyment needs human playtests. Retention needs actual return visits.

### Five ablations

The main study combines finding problems, writing suggestions and selecting them. Run each comparison separately with the same baseline, development budget and blind evaluation rules. Prioritize **C and D** to test the value of voting and player feedback.

| Comparison | Hold fixed | Vary | Question |
| --- | --- | --- | --- |
| A · Visual input | Player model, identical private game records and developer | Text alone vs. the same text with a fixed helper’s captions. Collect new proposals and votes in each condition. | Does visual evidence improve suggestions? |
| B · Developer | One group’s frozen Top 10, tools and budget | Shared developer vs. that group’s own model. | Who implements the same feedback better? The own-model condition also shows end-to-end performance. |
| C · Voting | The group’s deduplicated pool and developer | Elected ten vs. repeated uniform draws of ten without replacement within each draw. Hide ranks and counts, shuffle every list and build each independently. | Does voting select more useful ideas than random sampling? |
| D · Feedback | Developer, baseline code, review tools and budget | Give the Top 10 vs. have the developer review and edit the game without player feedback. Test both against the baseline. | How much does player feedback add beyond the developer’s own review? |
| E · Play experience | Replay count, presentation, seat visibility rules and separate elections | Each group reviews its own replays vs. all groups reviewing identical anonymous replays. Collect fresh proposals and votes in both conditions. | Do feedback differences persist when everyone sees the same situations? |

**Scope of the vision test.** A holds gameplay fixed and works for text-only models. For a model with native vision, add a third condition with direct screenshots. To study how seeing the game changes decisions, replay matched openings and seats with vision on or off during play. Report that comparison separately.

**Interpreting results.** Prespecify primary measures and tolerable regressions. Report changes from baseline with uncertainty. Preserve tester or opening pairs in paired tests. Compare first impressions and retention by original randomized assignment. To compare model performance across runs, independently repeat the full process from play through voting and development. A group’s 500 votes yield one shortlist per run. They do not represent 500 independent builds.
