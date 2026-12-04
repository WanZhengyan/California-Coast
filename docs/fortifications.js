// Each profile is the total value of the city's single defensive perimeter.
export const FORTIFICATIONS={
  walls:{name:'City walls',tech:'tactics',era:'frontier',required:14,health:50,guard:7,counter:9,
    description:'City center defenses: +50 maximum health, 7 less damage per hit and +9 melee retaliation.'},
  industrialWalls:{name:'Industrial bastions',tech:'metallurgy',era:'industrial',required:32,health:70,guard:11,counter:13,
    description:'City center defenses: +70 maximum health, 11 less damage per hit and +13 melee retaliation.'},
  modernWalls:{name:'Modern fortifications',tech:'motorization',era:'modern',required:52,health:85,guard:16,counter:18,battery:{range:2,damage:32},
    description:'City center defenses: +85 maximum health, 16 less damage per hit and +18 melee retaliation. The battery fires once per round, dealing up to 32 damage within two hexes.'},
  futureWalls:{name:'Integrated defense grid',tech:'distributedInfrastructure',era:'future',required:88,purchaseRate:16,health:120,guard:23,counter:24,battery:{range:3,damage:48},
    description:'City center defenses: +120 maximum health, 23 less damage per hit and +24 melee retaliation. The battery fires once per round, dealing up to 48 damage within three hexes.'}
};
const tiers=Object.keys(FORTIFICATIONS);
export const cityCenterProject=item=>Object.hasOwn(FORTIFICATIONS,item);
export const wallForEra=era=>tiers.find(key=>FORTIFICATIONS[key].era===era);
export const strongestWall=buildings=>tiers.findLast(key=>buildings?.includes(key));
export const defenseProfile=buildings=>FORTIFICATIONS[strongestWall(buildings)];

// Stored work and an unfinished older perimeter can be invested in its successor.
export function creditedWallTiers(city,item) {
  return tiers.slice(tiers.indexOf(strongestWall(city.buildings))+1,tiers.indexOf(item)+1);
}
