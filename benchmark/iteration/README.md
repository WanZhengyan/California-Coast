# Four independent feedback cohorts

[中文说明](./README.zh-CN.md) · [Original benchmark](../README.md) · [Offline validation and all four shortlists](./OFFLINE.md)

The experiment separates feedback quality from development. Each of GPT, Claude, Gemini and DeepSeek has its own 100 playtesters, opponent pool, election and ten winning suggestions. No cohort sees another cohort's proposals. Each candidate starts from the same unmodified game snapshot.

## Run offline

Use Node.js 22.13 or newer at the repository root. No npm packages, API keys or room server are needed. Open [California-Coast.code-workspace](../California-Coast.code-workspace) in VS Code. Select **Terminal → Run Task** and choose an **Iteration** task, or select **Iteration · Debug shared and self offline** in Run and Debug and press F5.

| Command | Experiment |
| --- | --- |
| `npm run iteration:estimate` | Forecast both arms, including development |
| `npm run iteration:test` | Check safeguards with offline fixtures |
| `npm run iteration:smoke` | Try both arms with 12 agents per cohort |
| `npm run iteration:mock` | Run 400 agents, 400 proposals and 2,000 votes with one shared developer |
| `npm run iteration:ablation` | Repeat development with each cohort's own model, reusing its election |
| `npm run iteration -- mock --arm self` | Run only the four self-developed builds |

The default **shared** arm holds the developer fixed so differences reflect the selected feedback as interpreted by that developer. The **self** arm measures end-to-end performance. Use **both** in one run for a paired ablation. Within each cohort the two developers receive byte-identical prompts, including the same ranked list. The report subtracts shared from self on each metric. Identical developers provide a useful control. Independent live completions can still differ.

## Protocol

1. **Play.** Shuffle 100 agents into 50 pairs and play two games per pair with reversed seats. All cohorts share the pairing, maps, starts and initiative. LA, SF and San Diego rotate across seeds. Standard games use the benchmark's async decision interface and private seat views. By default, observe the first eight rounds with up to 12 requests per seat per round. A cutoff has no winner. Mock agents vary their first production choice with a seed and otherwise use the local governor.
2. **Propose.** Each agent gets its own two opening records with orders, scores and outcomes, plus a suggested area of focus. Focus assignments match across cohorts. Mock proposals use those orders and independent random streams. This first experiment permits changes of one or two points in either direction to [18 early production, research and civic costs](./changes.mjs).
3. **Vote.** Merge suggestions for the same target and direction. Take the lower median absolute change and use a seeded choice among matching explanations. Keep opposing directions separate. Remove common agent and model labels. Voters get their own play records and a shuffled menu of anonymous options. Opaque option IDs are specific to a cohort and ballot. Every coauthor is ineligible to support their own proposal. Reject anything other than five distinct permitted IDs. Fewer than ten clusters stops the run.
4. **Develop.** Rank by approvals divided by eligible voters, breaking exact ties with a seeded shuffle. Each developer sees only the ten ranked costs, changes and anonymized explanations. The developer can reduce the magnitude or defer an edit, including conflicting changes. The patch validator permits only a nonempty set of ranked changes with at most one edit per target. Paths, code, new targets and sign reversals are rejected. Local code applies the checked numbers to a fresh copy of the actual rules and catalogs.
5. **Evaluate.** Freeze all patches before evaluation. Run the baseline and each candidate in separate module graphs on four unseen seeds with 12 rounds per seed. Both seats use the same fixed governor with one starting settler. Repeat every trial from scratch, require identical action and state hashes on replay and pair versions by seed, map and initial state. Policies may react differently to different versions.
6. **Select locally.** Count technologies, civics and buildings held by each seat at each round end. Average the lower count, two-seat mean and absolute gap over all rounds and seeds. Require a strict gain in the lower count, no decline in the mean, no increase in the gap and no earlier elimination on any paired seed. On a failed check, no change or interruption, the corresponding local pointer stays on the baseline. The pipeline never commits, pushes or deploys.

These metrics describe early development and disparities. They cannot establish full-match balance, visual quality or enjoyment. A shared developer can still favor a particular writing style. For research, predeclare the outcome and repeat whole experiments with fresh seeds. Treat each seed as a paired unit. Mock agents share a policy and cannot measure real model ability.

## Inspect or roll back

The default is a fresh directory in `benchmark-runs/`. To name it and inspect a single cohort, run the following. The last command switches only the shared Claude branch back to the verified baseline.

```sh
npm run iteration -- mock --arm both --out benchmark-runs/study
npm run iteration -- active benchmark-runs/study shared claude
npm run iteration -- rollback benchmark-runs/study shared claude
```

- `report.md` and `summary.json` record the initial decisions and paired effects. Use `active` after a manual rollback.
- `manifest.json` records the schedule, limits and baseline digest. `status.json` includes completion and stage usage. `requests.jsonl` holds non-game request hashes and model metadata.
- `cohorts/<model>/` contains action and game logs, comments, the election audit trail and `top10.json`. Keep the raw author mappings private. Anonymity applies to voter and developer inputs. Writing style could still reveal clues.
- `baseline/docs/` and each `<arm>/<model>/docs/` are independent game copies. Each build has `patch.json` with implemented and deferred ranks, `holdout.json` and a local `active.json`. Rollback checks SHA-256 and keeps the candidate and logs for inspection. Allow about 250 MB for both arms.

## Developer selection and spending

`--developer` accepts an ID from [models.json](../models.json) or a separate model profile path. The offline default uses the GPT catalog entry as a pricing and simulation label. For a higher-capability developer, provide a JSON object with `vendor`, the model name under the chosen route key (`native`, `litellm` or `openrouter`), and positive `input` and `output` rates in USD per million tokens. Use environment variables for credentials. These examples stay offline.

```sh
npm run iteration -- estimate --arm both --developer claude --route native
npm run iteration -- mock --agents 20 --seed 901 --rounds 4 --holdouts 6 --eval-rounds 16 --budget-usd 5 --max-calls 5000
```

One ledger covers play including retries, 400 comments, 400 five-choice ballots and four or eight developer requests. Evaluation is local. The [forecast](./budget.mjs) assumes up to six decisions per turn and fixed token volumes. The heavy scenario fills output and turn allowances at the same assumed input lengths. Mock limits apply to simulated usage.

Only explicit `live` mode with `--allow-paid`, positive `--budget-usd` and `--max-calls` can send requests. Live shared development also requires an explicit developer. No VS Code task enables this. The preflight checks expected spend and calls. Each request reserves capacity before dispatch. Usage is charged at the larger of the reported cost and the calculated estimate. Provider errors, missing usage, missing model IDs, routing drift or duplicate resolved player models stop the run. Verify model rates and use provider billing limits before any future live run.
