import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { handleRoom } from "../lib/room-service.js";

export function roomFixture(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  sqlite.exec(readFileSync(new URL("../drizzle/0000_game_rooms.sql", import.meta.url), "utf8"));
  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {bind(...args) {
        return {
          async first() { return statement.get(...args) || null; },
          async run() { return {meta: {changes: statement.run(...args).changes}}; },
        };
      }};
    }
  };
  const playerTickets=new Map();
  async function request(method, payload, token) {
    const url = new URL("https://game.test/api/room");
    const headers = new Headers();
    if (token) headers.set("Authorization", "Bearer " + token);
    let body;
    if (method === "GET") {
      for (const [key, value] of Object.entries(payload)) url.searchParams.set(key, value);
    } else {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(payload);
    }
    const response = await handleRoom(new Request(url, {method, headers, body}), db);
    const value = response.status === 204 ? null : await response.json();
    if (value?.token && value.room?.role==='player') {
      const tickets=playerTickets.get(value.room.code) || new Set();
      tickets.add(value.token);
      playerTickets.set(value.room.code,tickets);
    }
    return {status: response.status, value};
  }
  async function call(method, payload, token, expected = 200) {
    const {status, value} = await request(method, payload, token);
    assert.equal(status, expected, JSON.stringify(value?.error));
    return value;
  }
  // Gameplay tests enter via the regular ready calls. Age only the saved lobby
  // deadline to avoid waiting eight real seconds for every unrelated board test.
  async function launch(code,token) {
    for(const seatToken of playerTickets.get(code) || []){
      const {room}=await call('GET',{code},seatToken);
      await call('POST',{op:'ready',code,ready:true,revision:room.revision},seatToken);
    }
    const row=sqlite.prepare("SELECT json_extract(members,'$[0].startAt') AS deadline FROM game_rooms WHERE code=?").get(code);
    assert.ok(Number.isInteger(row.deadline),'only an armed countdown may launch');
    sqlite.prepare("UPDATE game_rooms SET members=json_set(members,'$[0].startAt',?) WHERE code=?").run(Date.now()-1,code);
    return call('GET',{code},token);
  }
  const fetch=(url,options)=>handleRoom(new Request(new URL(url,'https://game.test'),options),db);
  return {db,sqlite,request,call,fetch,launch};
}
