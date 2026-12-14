import {SETTLER_MIN_POPULATION} from './population.js';
import {ERA_UNITS} from './progression.js';
import {VESSELS} from './maritime.js';
import {REGIMENTS} from './regiments.js';

export const UNIT_TYPES = {
  settler: {name:"Settler", description:"Founds a new city at least four hexes from another city. Train or buy at " + SETTLER_MIN_POPULATION + " or more residents. One resident leaves when the settler deploys.", era:"frontier", maxHp:60, moves:2, range:0, strength:0, defense:0, required:14},
  scout: {name:"Scout", era:"frontier", role:"Recon unit", moves:3, maxHp:65, range:1, strength:22, defense:0, required:7, captures:false,
    description:"Scouts have 3 movement points and can survey resources. They can fight inside cities and enter them at 0 HP. They cannot damage cities, upgrade or choose combat drills."},
  builder: {name:"Builder", era:"frontier", maxHp:60, moves:2, range:0, strength:0, defense:0, required:9},
  melee: {name:"Militia", era:"frontier", captures:true, upgrade:"riflemen", upgradeCost:10, maxHp:100, moves:2, range:1, strength:42, defense:0, required:10},
  ranged: {name:"Rangers", era:"frontier", captures:false, upgrade:"cannon", upgradeCost:19, maxHp:80, moves:2, range:2, strength:35, defense:0, required:12},
  ...ERA_UNITS,
  ...VESSELS,
  ...REGIMENTS
};
