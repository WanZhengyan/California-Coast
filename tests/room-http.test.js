import assert from "node:assert/strict";
import { test } from "node:test";
import { handleRoomHTTP, PROJECT_ORIGIN } from "../lib/room-http.js";
import { roomFixture } from "./room-fixture.js";

test("the Pages origin can preflight room actions with Content-Type and Authorization", async () => {
  const request=new Request("https://api.test/api/room",{
    method:"OPTIONS",headers:{Origin:PROJECT_ORIGIN,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"Authorization, Content-Type"}
  });
  const response=await handleRoomHTTP(request,null);
  assert.equal(response.status,204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"),PROJECT_ORIGIN);
  assert.match(response.headers.get("Access-Control-Allow-Headers"),/Authorization/i);
  assert.match(response.headers.get("Access-Control-Allow-Headers"),/Content-Type/i);
  assert.match(response.headers.get("Access-Control-Allow-Methods"),/POST/);
});

test("an independently deployed Worker can allow a fork's Pages origin",async () => {
  const origin="https://civitas-fork.github.io";
  const request=new Request("https://api.test/api/room",{method:"OPTIONS",headers:{Origin:origin}});
  assert.equal((await handleRoomHTTP(request,null)).status,403);
  const fork=await handleRoomHTTP(request,null,origin);
  assert.equal(fork.status,204);
  assert.equal(fork.headers.get("Access-Control-Allow-Origin"),origin);
});

test("an armed lobby starts in the database after eight seconds without another request", async t => {
  t.mock.timers.enable({apis:["Date","setTimeout"],now:Date.UTC(2026,0,1)});
  const {db,sqlite}=roomFixture(t);
  const tasks=[];
  const request=new Request("https://api.test/api/room",{method:"POST",body:JSON.stringify({
    op:"create",name:"Observer",hostRole:"spectator",spectatorSeats:[true,false],
    seats:[{kind:"bot",team:0,difficulty:"easy"},{kind:"bot",team:1,difficulty:"easy"}]
  })});
  const response=await handleRoomHTTP(request,db,PROJECT_ORIGIN,task=>tasks.push(task));
  assert.equal(response.status,201);
  const {room:created,token}=await response.json();
  assert.equal(created.startInMs,null);
  assert.equal(tasks.length,0);
  const ready=new Request("https://api.test/api/room",{method:"POST",headers:{Authorization:"Bearer "+token},
    body:JSON.stringify({op:"ready",code:created.code,revision:created.revision,ready:true})});
  const confirmation=await handleRoomHTTP(ready,db,PROJECT_ORIGIN,task=>tasks.push(task));
  assert.equal(confirmation.status,200);
  const {room}=await confirmation.json();
  assert.equal(room.phase,"lobby");
  assert.equal(room.startInMs,8000);
  assert.equal(tasks.length,1);
  const select=sqlite.prepare("SELECT revision,game FROM game_rooms WHERE code=?");
  t.mock.timers.tick(7999);
  assert.equal(select.get(room.code).game,null);
  t.mock.timers.tick(1);
  await tasks[0];
  const row=select.get(room.code);
  assert.equal(row.revision,room.revision+1);
  assert.equal(JSON.parse(row.game).phase,"playing");
});
