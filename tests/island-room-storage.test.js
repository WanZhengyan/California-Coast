import assert from "node:assert/strict";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { getMap } from "../docs/rules.js";
import { prepareBattle } from "../docs/battle-reports.js";
import { roomFixture } from "./room-fixture.js";

test("an eight-seat Epic island campaign can save a fully charted late game above D1's row limit", async t => {
  const {call, launch, sqlite} = roomFixture(t);
  const seats = Array.from({length:8}, (_, team) => ({kind:"human", team}));
  const host = await call("POST", {op:"create", name:"海峡舰队", seats, mapId:"channel-islands", mapSize:"epic"}, null, 201);
  const code = host.room.code;
  const tokens = [host.token];
  for (let seat = 1; seat < seats.length; seat++) {
    const joined = await call("POST", {op:"join", code, name:"Fleet " + seat});
    tokens.push(joined.token);
  }
  const {room} = await launch(code, host.token);
  const readRow = () => sqlite.prepare(
    "SELECT game, revision, length(CAST(game AS BLOB))+length(CAST(members AS BLOB))+length(code)+64 AS bytes FROM game_rooms WHERE code=?"
  ).get(code);
  const game = JSON.parse(readRow().game);
  const seat = game.turn;
  const unit = game.units.find(u => u.seat === seat);
  const chart = Object.fromEntries(Object.entries(game.board).map(([tile, cell]) => [tile, cell.resource ?? null]));
  game.exploration = seats.map(() => chart);
  game.round = 144;
  // Keep the actual combat report format, including a city and its garrison.
  const target = {name:"圣克莱门特港", seat:(seat + 1) % 8, tile:unit.tile, hp:33};
  const hit = {attackerHpAfter:70, defenderType:"city", defenderHpAfterHit:1, damage:32, retaliation:12,
    cityGarrison:[{seat:target.seat, type:"riflemen", hpBefore:88, hpAfter:70}]};
  prepareBattle(game, {...unit, type:"frigate", hp:82}, target, hit, {siegeStage:"walls", cityName:target.name, citySeat:target.seat})();
  const report = game.battleReports[seat][0];
  const journal = Array.from({length:48}, (_, i) => ({...report, id:i + 1, round:game.round - 47 + i}));
  game.battleReports = seats.map(() => journal);
  const ocean = getMap(game).tiles.filter(tile => tile.terrain === "ocean");
  for (const [index, tile] of ocean.slice(0, 1400).entries()) {
    game.units.push({id:"u" + game.nextId++, seat:index % 8, type:"frigate", tile:tile.id,
      hp:110, maxHp:110, moves:3, maxMoves:3, charges:0, sleeping:true});
  }
  const raw = JSON.stringify(game);
  assert.ok(Buffer.byteLength(raw) > 2_000_000, "the unpacked campaign should exceed one D1 row");
  sqlite.prepare("UPDATE game_rooms SET game=? WHERE code=?").run(raw, code);

  const order = (type, revision, status = 200) => call("POST", {
    op:"action", code, revision, action:{type, unit:unit.id}
  }, tokens[seat], status);
  await order("sleepUnit", room.revision);
  const stored = readRow();
  assert.match(stored.game, /^cc-gzip-v1:/);
  assert.ok(stored.bytes < 2_000_000);
  const decoded = JSON.parse(gunzipSync(Buffer.from(stored.game.slice("cc-gzip-v1:".length), "base64")));
  assert.deepEqual(decoded.battleReports, game.battleReports);
  assert.deepEqual(decoded.units.at(-1), game.units.at(-1));
  assert.equal(decoded.units.find(u => u.id === unit.id).sleeping, true);

  await order("wakeUnit", room.revision, 409);
  assert.deepEqual(readRow(), stored);
  const rejoined = (await call("GET", {code}, tokens[seat])).room;
  assert.equal(rejoined.game.units.find(u => u.id === unit.id).sleeping, true);
  const awake = (await order("wakeUnit", rejoined.revision)).room;
  assert.equal(awake.revision, room.revision + 2);
  assert.ok(!awake.game.units.find(u => u.id === unit.id).sleeping);
});
