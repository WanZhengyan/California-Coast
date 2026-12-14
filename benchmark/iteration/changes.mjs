import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {BUILDINGS, UNIT_TYPES, TECHS, CIVICS} from '../../docs/rules.js';
import {seededRandom} from '../../docs/opening.js';

// Keep the editable surface separate from the evaluator. The model never provides
// JavaScript, a path, a property name, a test, or the numeric baseline.
const controls = new Map();
function allow(file, table, objects, field, resource, names) {
  for (const target of names.split(' ')) {
    const item = objects[target];
    const base = item[field];
    if (!Number.isSafeInteger(base) || base<5) throw Error('Recheck baseline cost of '+target);
    controls.set(target,{file,table,field,target,name:item.name,resource,base});
  }
}
allow('rules.js','BUILDINGS',BUILDINGS,'required','production','granary neighborhood workshop monument shop theatreSquare');
allow('unit-types.js','UNIT_TYPES',UNIT_TYPES,'required','production','builder settler scout');
allow('progression.js','TECHS',TECHS,'cost','science','agronomy industry civics navigation mechanics');
allow('progression.js','CIVICS',CIVICS,'cost','culture','charter publicWorks landRegistry marketCharters');

export const catalog = [...controls.values()].map(({target,name,resource,base})=>({target,name,resource,base}));
const exact = (row,keys) => row && typeof row==='object' && !Array.isArray(row) &&
  Object.keys(row).length===keys.split(',').length && Object.keys(row).sort().join(',')===keys;
const validDelta = n => [-2,-1,1,2].includes(n);

export function commentFor(agent, proposal) {
  if (!exact(proposal,'delta,reason,target') || !controls.has(proposal.target) || !validDelta(proposal.delta) ||
      typeof proposal.reason!=='string' || !proposal.reason.trim() || proposal.reason.length>180 ||
      /[\u0000-\u001f\u007f]/u.test(proposal.reason)) throw Error('Invalid change proposal');
  const {target,delta,reason} = proposal;
  const {name,resource,base} = controls.get(target);
  const text = `[${target}] ${name} base ${resource} cost ${base} → ${base+delta}. ${reason.trim()}`;
  return {agent,key:target+'/'+Math.sign(delta),target,delta,text};
}

// Reconstruct the machine-readable change from the local raw record, never
// from the displayed prose. Neither author IDs nor vote totals go to development.
export function briefFor({top,clusters}, comments) {
  if (top.length!==10) throw Error('Expected ten winning proposals');
  return top.map(({id,text},i)=>{
    const {representative} = clusters.find(group=>group.id===id);
    const {target,delta} = comments.find(item=>item.agent===representative);
    return {rank:i+1,text,target,delta,base:controls.get(target).base};
  });
}

export function mockDeveloper(brief, developerName) {
  const seen = new Set(), changes = [];
  for (const {rank,target,delta} of brief) {
    if (seen.has(target)) continue;
    seen.add(target);
    const conservative = seededRandom(0,'developer/'+developerName+'/'+target)() < 0.5;
    changes.push({rank,delta:conservative ? Math.sign(delta) : delta});
  }
  return {changes};
}

export function validatePatch(brief, answer) {
  if (!exact(answer,'changes') || !Array.isArray(answer.changes) ||
      !answer.changes.length || answer.changes.length>10) throw Error('Invalid developer patch');
  const touched = new Set();
  return answer.changes.map(change=>{
    if (!exact(change,'delta,rank') || !Number.isInteger(change.rank)) throw Error('Invalid developer edit');
    const {rank,delta} = change;
    const request = brief[rank-1];
    if (!request || !validDelta(delta) || Math.sign(request.delta)!==Math.sign(delta) ||
        Math.abs(delta)>Math.abs(request.delta) || touched.has(request.target)) throw Error('Edit outside winning proposals');
    const {target} = request;
    touched.add(target);
    const {base} = controls.get(target);
    return {rank,target,base,value:base+delta};
  });
}

// Append assignments only to freshly forked modules. The catalog entries are
// shared by the engine and its menus. No source rewriting in the checkout.
export function applyPatch(docsDir, brief, answer) {
  const changes = validatePatch(brief,answer);
  for (const {target,value} of changes) {
    const {file,table,field} = controls.get(target);
    appendFileSync(join(docsDir,file),`\n${table}.${target}.${field} = ${value};\n`);
  }
  return changes;
}
