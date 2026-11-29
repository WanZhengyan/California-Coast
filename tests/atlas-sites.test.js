import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasSites,atlasFoundationKind} from '../docs/atlas-sites.js';
import {getAtlasPlace} from '../docs/atlas.js';

const tiles=new Map(Array.from({length:10},(_,i)=>[String(i),{id:String(i),q:i,r:1,terrain:'plains',landmark:'griffith'}]));
const city={id:'host',tile:'0',seat:0,population:5,portTile:'1',
  buildings:['granary','harbor','shop','workshop','walls','modernWalls','ucla','shipyard'],
  buildingSites:{granary:'0',shop:'0',shipyard:'1'},queue:{item:'academy',site:'3'}};
const board={'0':{owner:0},'1':{owner:null},'2':{owner:0,facility:'workshop',facilityCity:'host'},
  '3':{owner:0},'4':{owner:0,wonder:'ucla'},'5':{owner:0,improvement:'farm',resource:'grain',pillaged:true},
  '6':{naturalWonder:'laBrea'},'7':{fieldStation:'post'},'8':{owner:0,level:1}};

test('one main structure per tile with independent ports, campuses, city wings and modern walls',()=>{
  const sites=atlasSites(board,[city],tiles);
  assert.equal(sites.size,8);
  assert.equal(sites.get('0').item,'cityCenter');assert.equal(sites.get('0').annex,'shop');
  assert.equal(sites.get('0').wall,'modernWalls');assert.equal(atlasFoundationKind(sites.get('0')),'fort');
  assert.equal(sites.get('1').item,'shipyard');assert.equal(sites.get('1').kind,'harbor');
  assert.equal(sites.get('2').item,'workshop');assert.equal(sites.get('3').kind,'works');
  assert.equal(sites.get('4').kind,'campus');
  assert.deepEqual(sites.get('5'),{kind:'improvement',item:'farm',owner:0,pillaged:true});
  assert.equal(sites.get('6').kind,'nature');assert.equal(sites.get('7').kind,'station');
  assert.equal(getAtlasPlace(tiles.get('5'),board['5'],sites.get('5')),null);
  assert.equal(getAtlasPlace(tiles.get('4'),board['4'],sites.get('4')).name,'UCLA');
  assert.equal(getAtlasPlace(tiles.get('8'),board['8']).name,'Griffith Observatory');
});

test('old construction and co-location preserve occupied structures and never invent a missing harbor berth',()=>{
  const old={...city,buildings:['harbor','shipyard','shop','workshop','ucla'],buildingSites:undefined,
    queue:{item:'granary',progress:2,required:10}};
  let sites=atlasSites(board,[old],tiles);
  assert.equal(sites.get('0').annex,'shop');
  assert.equal(sites.get('0').construction,'granary');
  assert.equal(sites.get('1').item,'shipyard');
  sites=atlasSites(board,[{...old,portTile:null,queue:{item:'harbor'}}],tiles);
  assert.equal(sites.get('0').construction,undefined);assert.equal(sites.has('1'),false);
  sites=atlasSites(board,[{...old,queue:{item:'harbor',portTile:'9'}}],tiles);
  assert.equal(sites.get('9').kind,'works');
  sites=atlasSites(board,[{...old,queue:{item:'academy',site:'5'}}],tiles);
  assert.equal(sites.get('5').item,'farm');assert.equal(sites.get('5').construction,'academy');
  sites=atlasSites(board,[{...old,queue:{item:'settler'}}],tiles);
  assert.equal(sites.get('0').construction,undefined);
});

test('private queues and buildings disappear in fog while surveyed natural sites and stations persist',()=>{
  const fog={visible:new Set(['0','1']),explored:new Set(['0','1','2','3','5','6','7'])};
  const sites=atlasSites(board,[city],tiles,fog);
  assert.deepEqual([...sites.keys()].sort(),['0','1','6','7']);
  const publicBoard={'0':{owner:1,visibleBuildings:['shop','walls','modernWalls'],visibleBuildingSeat:1},
    '1':{owner:null,visibleBuildings:['harbor','shipyard'],visibleBuildingSeat:1}};
  const rival=atlasSites(publicBoard,[{id:'r',tile:'0',seat:1,buildings:[]}],tiles,fog);
  assert.equal(rival.get('0').annex,'shop');assert.equal(rival.get('0').wall,'modernWalls');
  assert.deepEqual(rival.get('1'),{kind:'harbor',item:'shipyard',owner:1});
  assert.equal(rival.get('0').construction,undefined);
});
