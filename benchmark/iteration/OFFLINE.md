# Offline validation · 400 mock agents

[Run instructions](./README.md) · [中文说明](./README.zh-CN.md)

Run `npm run iteration:ablation` with Node.js 24.24.0, seed 417003 and the game from [9e9eae7](https://github.com/WanZhengyan/California-Coast/commit/9e9eae74773985bf220bf32d0be2cf8669f3849f). The baseline game directory had SHA-256 `7e0c84602901718fb7dcc229a1c4211b5643c66fd4a1eb0ff4c80fbc9f3dc46e`.

All 400 games reached the eight-round observation limit. Replaying the 29,016 legal orders reproduced all ending states with zero forced actions. The 400 ballots contained 2,000 valid choices and no self or coauthor votes. Each cohort supplied exactly one Top 10 to both arms. The four shared builds had distinct content. Across both arms, eight candidate directories held six distinct games. Five passed the local checks and three retained the baseline. No model calls, charges or deployments occurred.

The offline meter simulated 29,824 requests, including 400 comments, 400 ballots and eight developer responses. The labels below identify local mock policies. They give no evidence about the real models.

| Cohort | Games | Comments | Unique | Ballots | Votes |
|---|---:|---:|---:|---:|---:|
| gpt | 100 | 100 | 24 | 100 | 500 |
| claude | 100 | 100 | 24 | 100 | 500 |
| gemini | 100 | 100 | 24 | 100 | 500 |
| deepseek | 100 | 100 | 25 | 100 | 500 |

## Paired changes from the common baseline

Counts include technologies, civics and buildings held at each round end, averaged across rounds and seeds. Larger trailing and mean values and smaller gaps are preferable.
The fixed seeds describe these openings only. Local acceptance never deploys a game.

| Arm | Cohort | Developer | Edits | Δ trailing | Δ mean | Δ gap | Initial decision | Reasons |
|---|---|---|---:|---:|---:|---:|---|---|
| shared | gpt | gpt-6-luna | 7 | 0.0417 | 0.0417 | 0.0000 | accepted |  |
| shared | claude | gpt-6-luna | 6 | 0.6250 | 0.5938 | -0.0625 | accepted |  |
| shared | gemini | gpt-6-luna | 6 | -0.1458 | -0.0729 | 0.1458 | rejected | no_trailing_gain, lower_mean_development, wider_seat_gap |
| shared | deepseek | gpt-6-luna | 6 | 0.2292 | 0.2396 | 0.0208 | rejected | wider_seat_gap |
| self | gpt | gpt-6-luna | 7 | 0.0417 | 0.0417 | 0.0000 | accepted |  |
| self | claude | claude-haiku-5-5 | 6 | 0.6250 | 0.5938 | -0.0625 | accepted |  |
| self | gemini | gemini-3.1-flash-lite | 6 | -0.0625 | 0.0417 | 0.2083 | rejected | no_trailing_gain, wider_seat_gap |
| self | deepseek | deepseek-flash | 6 | 0.1875 | 0.1771 | -0.0208 | accepted |  |

Check each active.json for the current version after manual rollback.

## Self minus shared on identical feedback

| Cohort | Same developer | Same build | Δ trailing | Δ mean | Δ gap |
|---|---|---|---:|---:|---:|
| gpt | true | true | 0.0000 | 0.0000 | 0.0000 |
| claude | false | true | 0.0000 | 0.0000 | 0.0000 |
| gemini | false | false | 0.0833 | 0.1146 | 0.0625 |
| deepseek | false | false | -0.0417 | -0.0625 | -0.0417 |

## Winning suggestions

Each cell in the last two columns is the implemented base cost. A dash means that the developer deferred that proposal. Each pair of opposing changes affects the same underlying value, so only one can be implemented.

### GPT

| Rank | Item | Requested | Votes / eligible | Shared | Self |
|---:|---|---:|---:|---:|---:|
| 1 | Workshop Engineering | 10 → 12 | 36 / 96 | 12 | 12 |
| 2 | Municipal Charter | 7 → 9 | 37 / 99 | 8 | 8 |
| 3 | Workshop Engineering | 10 → 9 | 35 / 99 | — | — |
| 4 | Land Surveying | 9 → 11 | 34 / 98 | 10 | 10 |
| 5 | Scout | 7 → 9 | 33 / 97 | 9 | 9 |
| 6 | Public Works | 8 → 6 | 31 / 95 | 6 | 6 |
| 7 | Municipal Charter | 7 → 5 | 31 / 95 | — | — |
| 8 | Land Registry | 19 → 17 | 30 / 94 | 18 | 18 |
| 9 | Land Surveying | 9 → 7 | 26 / 96 | — | — |
| 10 | Granary | 10 → 9 | 25 / 95 | 9 | 9 |

### Claude

| Rank | Item | Requested | Votes / eligible | Shared | Self |
|---:|---|---:|---:|---:|---:|
| 1 | Land Surveying | 9 → 11 | 36 / 99 | 10 | 10 |
| 2 | Scout | 7 → 5 | 35 / 97 | 5 | 5 |
| 3 | Workshop Engineering | 10 → 8 | 35 / 97 | 8 | 8 |
| 4 | Scout | 7 → 9 | 32 / 97 | — | — |
| 5 | Public Works | 8 → 7 | 31 / 95 | 7 | 7 |
| 6 | Workshop Engineering | 10 → 11 | 31 / 98 | — | — |
| 7 | Land Surveying | 9 → 8 | 30 / 95 | — | — |
| 8 | Municipal Charter | 7 → 6 | 30 / 96 | 6 | 6 |
| 9 | Granary | 10 → 9 | 28 / 96 | 9 | 9 |
| 10 | Municipal Charter | 7 → 8 | 28 / 98 | — | — |

### Gemini

| Rank | Item | Requested | Votes / eligible | Shared | Self |
|---:|---|---:|---:|---:|---:|
| 1 | Land Surveying | 9 → 10 | 41 / 99 | 10 | 10 |
| 2 | Municipal Charter | 7 → 6 | 35 / 96 | 6 | 6 |
| 3 | Scout | 7 → 9 | 36 / 99 | 9 | 8 |
| 4 | Land Surveying | 9 → 7 | 33 / 95 | — | — |
| 5 | Granary | 10 → 11 | 32 / 98 | 11 | 11 |
| 6 | Municipal Charter | 7 → 8 | 32 / 98 | — | — |
| 7 | Scout | 7 → 6 | 30 / 95 | — | — |
| 8 | Workshop Engineering | 10 → 11 | 31 / 99 | 11 | 11 |
| 9 | Public Works | 8 → 7 | 28 / 95 | 7 | 7 |
| 10 | Workshop Engineering | 10 → 9 | 28 / 96 | — | — |

### DeepSeek

| Rank | Item | Requested | Votes / eligible | Shared | Self |
|---:|---|---:|---:|---:|---:|
| 1 | Workshop Engineering | 10 → 11 | 36 / 98 | 11 | 11 |
| 2 | Municipal Charter | 7 → 6 | 34 / 95 | 6 | 6 |
| 3 | Scout | 7 → 5 | 33 / 96 | 5 | 6 |
| 4 | Scout | 7 → 8 | 32 / 98 | — | — |
| 5 | Land Surveying | 9 → 8 | 30 / 96 | 8 | 8 |
| 6 | Land Surveying | 9 → 11 | 30 / 98 | — | — |
| 7 | Municipal Charter | 7 → 9 | 30 / 99 | — | — |
| 8 | Workshop Engineering | 10 → 9 | 28 / 97 | — | — |
| 9 | Granary | 10 → 11 | 27 / 98 | 11 | 11 |
| 10 | Public Works | 8 → 7 | 26 / 96 | 7 | 7 |
