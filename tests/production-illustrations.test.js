import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {illustration, illustrationPath} from '../docs/illustrations.js';
import {catalogModel,miniatureMesh,miniatureCamera,inspectMapModel} from '../docs/miniature-preview.js';
import {projectMeshPoint} from '../docs/scene-mesh.js';
import {BUILDINGS, IMPROVEMENTS, UNIT_TYPES} from '../docs/rules.js';
import {SCIENCE_PROJECT} from '../docs/victory-rules.js';
import {RESOURCES} from '../docs/resources.js';
import {ledgerBody} from '../docs/resource-ledger.js';
import {translate} from '../docs/i18n.js';

test('production draws distinct volumetric models and retains the localized resource and project illustrations',()=>{
  const hashes=new Set(), models=new Set();
  const previews=readFileSync(new URL('../docs/production-art.css',import.meta.url),'utf8');
  const sheet=Buffer.from(previews.match(/data:image\/webp;base64,([^"]+)/)[1],'base64');
  assert.equal(sheet.toString('ascii',8,12),'WEBP');
  const cells=new Set();
  for(const [id,entry] of Object.entries({...UNIT_TYPES,...BUILDINGS,...IMPROVEMENTS,...RESOURCES,[SCIENCE_PROJECT.id]:SCIENCE_PROJECT})){
    const cell=previews.split('[data-art="'+id+'"] {background-position:')[1]?.split('}')[0];
    assert.ok(cell && !cells.has(cell),'Missing or reused first-paint art: '+id);
    cells.add(cell);
    const path=illustrationPath(id);
    const url=new URL('../docs/'+path,import.meta.url);
    const data=readFileSync(url);
    assert.equal(data.toString('ascii',0,4),'RIFF',id);
    assert.equal(data.toString('ascii',8,12),'WEBP',id);
    assert.equal(data.readUInt32LE(4)+8,data.length,id);
    assert.ok(data.length>3000,id);
    const hash=createHash('sha256').update(data).digest('hex');
    assert.ok(!hashes.has(hash),'Reused artwork: '+id);
    hashes.add(hash);
    if (Object.hasOwn(UNIT_TYPES,id) || Object.hasOwn(BUILDINGS,id) || Object.hasOwn(IMPROVEMENTS,id)) {
      const mesh=miniatureMesh(catalogModel(id)), markup=illustration(id);
      assert.ok(markup.includes('<coast-miniature') && markup.includes('data-model="'+id+'"') && !markup.includes('<img'),id);
      assert.ok(mesh.triangleCount>=12 && mesh.bounds[5]>mesh.bounds[2]+1,id);
      const shape=createHash('sha256');
      for(let i=0;i<mesh.vertices.length;i+=9) shape.update(Buffer.from(mesh.vertices.buffer,mesh.vertices.byteOffset+i*4,12));
      const key=shape.digest('hex');
      assert.ok(!models.has(key),'Reused model geometry: '+id);models.add(key);
      const yaw=.8,camera=miniatureCamera(mesh,yaw,120,76), ca=Math.cos(yaw),sa=Math.sin(yaw);
      for(let i=0;i<mesh.vertices.length;i+=9) {
        const [x,y,z]=mesh.vertices.subarray(i,i+3),[u,v]=projectMeshPoint(camera,x*ca-y*sa,x*sa+y*ca,z);
        assert.ok(u>0 && u<120 && v>0 && v<76,id+' outside preview');
      }
    } else {
      assert.equal(catalogModel(id),null);
      assert.ok(illustration(id).includes('src="'+path+'"'),id);
    }
    assert.notEqual(translate(entry.name,'zh-CN'),entry.name,id);
  }
  for(const id of [null,'unknown','toString','../outside']) {
    assert.equal(illustrationPath(id),null);
    assert.equal(illustration(id),'');
  }
});

test('inspecting garrisons, city annexes, historic shipyards and remembered landmarks uses the selected map geometry',()=>{
  const byId=Object.fromEntries(['c','h','n','f','x'].map(id=>[id,{id,terrain:'coast'}]));
  const city={id:1,seat:0,tile:'c',portTile:'h',buildings:['shop','harbor','shipyard','walls'],population:6};
  const state={cities:[city],board:{c:{owner:0},h:{},n:{naturalWonder:'laBrea'},f:{fieldStation:'archive'},x:{improvement:'farm'}},
    intel:{explored:['c','h','n','f'],visible:['c','h']}};
  const town=inspectMapModel(state,byId.c,byId);
  assert.equal(town.city,city);assert.equal(town.annex,'shop');assert.equal(town.wall,'walls');
  assert.equal(inspectMapModel(state,byId.h,byId).item,'shipyard');
  assert.deepEqual(inspectMapModel(state,byId.c,byId,{seat:0,type:'melee'}),{kind:'unit',item:'melee',owner:0});
  assert.equal(inspectMapModel(state,byId.n,byId).kind,'nature');
  assert.equal(inspectMapModel(state,byId.f,byId).kind,'station');
  for (const t of [byId.c,byId.h,byId.n,byId.f]) assert.ok(miniatureMesh(inspectMapModel(state,t,byId),t).triangleCount>20);
  assert.equal(inspectMapModel(state,byId.x,byId,{seat:1,type:'scout'}),null);
});

test('the supply ledger pairs each balance and both of its dispatch buttons with that cargo’s illustration',()=>{
  const accounts=Object.fromEntries(Object.keys(RESOURCES).map(key=>[key,{stock:3,income:1}]));
  const state={cities:[],turn:0,phase:'playing',round:1,players:[{}]};
  const rows=ledgerBody(state,0,accounts,null,false,String).split('<div class="cargo-row">').slice(1);
  assert.equal(rows.length,Object.keys(RESOURCES).length);
  for(const [i,[id,item]] of Object.entries(RESOURCES).entries()){
    assert.ok(rows[i].includes(illustration(id)));
    assert.ok(rows[i].includes('<strong>'+item.name+'</strong>'));
    assert.ok(rows[i].includes('data-act="cargo-'+id+'-sell"'));
    assert.ok(rows[i].includes('data-act="cargo-'+id+'-city"'));
  }
});

test('the treasury shows both balances, actual signed income and a route to spending influence',()=>{
 const state={cities:[],players:[{capital:22,influence:8}],turn:0,round:2,phase:'playing'};
 const accounts=Object.fromEntries(Object.keys(RESOURCES).map(id=>[id,{stock:0,income:0}]));
 const html=ledgerBody(state,0,accounts,null,false,String,{capitalIncome:-2,influenceIncome:4});
 for(const token of ['Treasury</span> · 22','Influence</span> · 8','Income per turn</span> -2','Income per turn</span> +4','12 influence','data-influence-open'])assert.ok(html.includes(token),token);
});

import {drawCivicBuilding} from '../docs/construction-art.js';

test('city buildings have individual map silhouettes even without faction colors',()=>{
  const drawn=new Map();
  for(const id of ['exchange','laboratory','academy','shop','grainMill','foundry','printingHouse','workshop','shipyard','neighborhood']){
    const geometry=[];
    const g=new Proxy({},{
      get:(_,key)=>(...args)=>geometry.push([key,...args]),
      set:()=>true
    });
    drawCivicBuilding(g,id,20,25,'#ddd',.78);
    assert.deepEqual(geometry.slice(0,3),[['save'],['translate',20,25],['scale',.78,.78]]);
    assert.deepEqual(geometry.at(-1),['restore']);
    const fingerprint=JSON.stringify(geometry);
    assert.equal(drawn.has(fingerprint),false,id+' shares a silhouette with '+drawn.get(fingerprint));
    drawn.set(fingerprint,id);
  }
});
