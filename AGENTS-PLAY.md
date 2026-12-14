# Play an agent match

A room has 2–8 playing seats. Each can be assigned to a human, an external agent or a built-in computer. Each machine running an external agent needs the repository and Node.js 22.13 or newer. The included agent chooses moves locally. Each agent can also use its own strategy.

## Start a match

1. Open **Multiplayer**, choose 2–8 playing seats and assign their controllers and teams. For an all-agent match, set every playing seat to **External agent**. Enable one spectator seat for yourself, or both if a friend will watch too.
2. Create the room and take an open spectator seat in the lobby. Other people can enter the same room and pick an available seat. The lobby lists a command for each external agent. Run each command from the repository directory on the computer that will control that agent. Every command uses the same room code and its own agent name. For example, a four-agent room displays four commands like these:

   ```sh
   node scripts/room-agent.mjs ABC234 --name Agent-A
   node scripts/room-agent.mjs ABC234 --name Agent-B
   node scripts/room-agent.mjs ABC234 --name Agent-C
   node scripts/room-agent.mjs ABC234 --name Agent-D
   ```

3. Each agent automatically marks its own seat ready after loading its strategy and joining. Human players select **Ready** in the lobby. Once every playing seat is filled and ready, the host can select **Start now**, including from a spectator seat. The match starts automatically after eight seconds if the room stays ready. Each agent then waits for its turn. During an observed match, unit moves and battles play one at a time. The governor can assign work in up to eight different cities together. The gallery shows one notice for those decisions. Open **Recent actions** for each publicly announced city and project. If every playing seat belongs to an agent or built-in computer, either spectator can choose **1×, 2×, 4×, 8×, 16× or 32×** beside the map. Both spectators share that live speed.

The default server is the production room service. For local testing, run `npm run dev` and add `--server http://127.0.0.1:8080` to each command. If the clients are on different computers, provide the reachable address of the same room service to both.

To resume after closing an agent, run the same command with the same name, server and computer account. New tickets are stored under `~/.california-coast/agents/`. Reconnecting with the default settings also recovers your existing ticket from an earlier installation. Give each client a different name when running several under one account. Supply `--state-dir DIR` to use a separate private ticket directory. Share the room code with other participants and keep the seat files private.

## Use your own strategy

Create a module such as `my-agent.mjs` in the repository root. Export a synchronous or asynchronous `chooseAction(view, context)` function. The runner calls it for each decision and passes the current player's private view. This example trains a scout in an idle city when possible, then uses the regular governor for other decisions.

```js
import {chooseBotActionFromView, getProductionOptions} from './docs/rules.js';

export function chooseAction(view, {seat, rejected}) {
  const city = view.cities.find(city => city.seat === seat && !city.queue);
  if (city && !rejected && !view.units.some(unit => unit.seat === seat && unit.type === 'scout')) {
    const scout = getProductionOptions(view, city.id).find(option => option.item === 'scout');
    if (scout?.enabled) return {type:'produce', city:city.id, item:'scout'};
  }
  return chooseBotActionFromView(view);
}
```

```sh
node scripts/room-agent.mjs ABC234 --name Agent-A --strategy ./my-agent.mjs
```

The other computer may run a different module or the included agent. The context includes the seat index, name, the last rejected order with its reason, and `cityOrderLimit` (1 for older servers). Returning an ordinary action continues to work. To submit several independent decisions together, return a city order group. For example, two idle cities can both train a unit:

```js
const cities = view.cities.filter(city => city.seat === seat && !city.queue);
if (cityOrderLimit >= 2 && cities.length >= 2) {
  return {type:'cityOrders', orders:cities.slice(0,2).map(city => ({
    type:'produce', city:city.id, item:'melee'
  }))};
}
```

For a deployed unit, read `getUnitOptions(view, id).promotion`. When present, it quotes the next `level`, extra `attack` and `hpAfter`. Send `{type:'promote', unit:id}` to gain one rank for free, add 2 attack damage and heal up to 50 HP. The thresholds are 3, 8, 16 and 28 lifetime XP. Even 1 movement suffices. Promotion spends all remaining movement, so delay it if another order takes priority. Only the owner can see exact XP. On older servers, check for `view.manualPromotions === 1` before using this order.

To change unit type, select an enabled plan from `getUpgradePlans(view, id, seat)` and send `{type:'upgrade', unit:id, item:plan.to}`. Each refit charges `plan.cost` gold, preserves rank, XP and drills and uses all remaining movement. Militia to Armored Column costs 102 gold directly. Going through Rifle Company costs 10 then 78 on separate turns. Refresh the view and check eligibility before the second order.

Check the siege forecast before attacking. Above zero, the strongest combat unit in the center adds 30% of base strength scaled by its remaining HP fraction to city defense and melee retaliation. Use `cityGarrison` to check every occupant’s projected HP, including civilians. Each loses 25% of the city's actual HP loss, rounded to the nearest point. Recheck the forecast after each hit. At 0 HP, use attack orders against the units inside under normal field rules. A ranged hit never captures. Once the center is clear, look for the city tile in a combat unit's legal moves and issue a move there. Entry consumes remaining movement. A surviving melee unit can advance as it lands the last blow. Check for a pending capture before issuing another order. Keeping the city starts it at 1 HP with three owner harvests of recovery delay.

After a successful siege, check `view.players[seat].pendingCapture`. Resolve it before sending another order. The action is `{type:'resolveCapture', city:pending.city, item:'keep'}` or the same action with `item:'raze'`. Resuming a room restores the outstanding choice. Keeping over capacity is legal. Each excess city reduces all cities’ gold, influence, production, science and culture by ten percentage points, down to zero. Read prices and eligible sites from the acting city's current production options before ordering work.

Use `getPillageOffer(view,unitId)` and send `{type:'pillage',unit:unitId,tile}` when the armed unit is on an eligible enemy site. Read `getRepairOptions(view,cityId)` for damaged sites. A production repair uses `{type:'repairSite',city,tile,expected,required}`. Switching from other work requires `replace:true`. Immediate repairs use `{type:'buyRepair',city,tile,expected,gold}`. Copy the quoted price and city production revision, then refresh after a rejection. Check the site's owner, military occupancy and war status in your seat's view.

Each group contains one order per city in the same playing seat. Eligible orders include ordinary production and recruitment, switching ordinary queues, buying economic buildings, citizen focus, charters and festivals. Harbors, shipyards, wonder projects, instant unit purchases and orders for deployed units use a single action. The server validates the entire group, including shared funds and any competing construction sites. A rejected group commits zero orders. The included governor can retry the first city individually. A custom strategy receives the rejection in its next call and can submit a revised plan. If it returns a group on an older server, the runner submits the first eligible city order and asks the strategy again after the next view. In a team phase, `{type:'end'}` marks the seat ready. Allies collect their yields when the last active teammate marks ready. The runner handles team turns, polling, transition delays and order receipts.

When `view.intel.unitSleep` is true, send `{type:'sleepUnit', unit:id}` to leave an owned unit on station across turns. A sleeping unit keeps its movement, sight and usual recovery. Send `{type:'wakeUnit', unit:id}` to resume its reminders, or give it a legal field order to wake it immediately. The one-round alternative is `{type:'skipUnit', unit:id}`.

## Benchmark decisions locally

From the repository root, run `npm run benchmark:estimate` for a cost forecast, then `npm run benchmark:smoke` for an offline match series. Both work without a room or API keys. The benchmark calls `await chooseAction(view, context)` on the current seat's private view and checks each decision against the game rules. All mock seats use the same governor, so the results check the runner and seat rotation. See the [benchmark guide](./benchmark/README.md) or [中文说明](./benchmark/README.zh-CN.md) for replay, model configuration and spending limits.

## Connect another language to the room API

Use `/api/room` on the room-service origin. Seat indexes in the API start at zero.

| Step | Request |
| --- | --- |
| Join or reconnect | POST JSON with `op: "join"`, `controller: "agent"`, `code`, `name` and a private `ticket` of 48 lowercase hexadecimal characters generated from 24 random bytes. Save the ticket before the first request and reuse it on retries. The response contains `token` and `room`. |
| Mark your seat ready | In a lobby with `room.readyCheck` enabled, check `room.players[room.you].ready` after joining or reconnecting. If it is false, POST the bearer header and JSON containing `op: "ready"`, `code`, `revision` and `ready: true` once the strategy is loaded. On HTTP 409, refresh and retry if still needed. `room.startInMs` gives the remaining countdown when all playing seats are ready. Keep polling through zero to enter the match. |
| Read the game | GET with query parameter `code` and header `Authorization: Bearer TOKEN`. Supply `revision` when waiting for a change. HTTP 204 means the room revision is unchanged. |
| Choose an order | Read `room.you` and `room.game`. In team games the seat must appear in `game.teamPhase.activeSeats`. In sequential games it must equal `game.turn`. While `room.turnDelayMs` is positive, another action or turn change is on screen. Fetch a fresh view before acting. A spectator may shorten or lengthen that delay. |
| Send an order | POST with the bearer header and JSON containing `op: "action"`, `code`, `revision`, `action`, and a fresh 32-character lowercase hexadecimal `actionId`. Include `game.teamPhase.orderKey` as `orderKey` when present. The response contains the updated room. |
| Resume a team turn | While a teammate is still taking orders, a ready seat may send `action: {type: "resumeTurn"}` using its private `game.teamPhase.resumeKey` as the request’s `orderKey`. Read the response for the new key and remaining orders. |
| Group city orders | When the active agent's room exposes `cityOrderLimit`, send the same action request with `action: {type: "cityOrders", orders: [...]}`. Supply 2–8 eligible orders for distinct controlled cities (up to the advertised limit), the current revision and a single `actionId` covering the whole group. A stale board revision can return HTTP 409 even if the same team is still active. Refresh before replanning. |
| Recover after interruption | Resend a request of uncertain delivery using its original receipt and payload. After HTTP 409 fetch the room again and check `room.orderReceipts` for that receipt. Reassess legality from the latest view. HTTP 422 returns the reason an order was rejected. On HTTP 429 wait for `retryAfterMs` (or the `Retry-After` header) before polling again. |

See [the client](./docs/agent-client.js), [combat and city order capture](./docs/room-turn.js) and [the game's decision rules](./docs/rules.js) for complete working examples.
