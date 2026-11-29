import {randomBytes, createHash} from 'node:crypto';
import {link, mkdir, readFile, unlink, writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {playRoomAgent} from '../docs/agent-client.js';

const usage = [
  'Join a California Coast room and play one external-agent seat.',
  'Usage: node scripts/room-agent.mjs ROOMCODE --name NAME [options]',
  '',
  '  --strategy FILE   JavaScript module exporting chooseAction(view, context).',
  '                    Uses the built-in governor and groups independent city orders by default.',
  '  --server URL      Room service origin. Defaults to the official service.',
  '  --state-dir DIR   Private reconnect ticket directory. Defaults to ~/.california-coast/agents.',
  '  --help, -h        Show this help.'
].join('\n');
async function readExistingTicket(path) {
  try {
    const ticket = (await readFile(path, 'utf8')).trim();
    if (!/^[a-f0-9]{48}$/.test(ticket)) throw new Error('The saved seat ticket is invalid: ' + path);
    return ticket;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function seatTicket(origin, code, name, stateDir, userDirectory = homedir()) {
  const directory = stateDir ?? join(userDirectory, '.california-coast', 'agents');
  const identity = createHash('sha256').update(JSON.stringify([origin,code,name])).digest('hex');
  const filename = identity + '.seat';
  const path = join(directory, filename);
  const current = await readExistingTicket(path);
  if (current) return current;
  const legacy = stateDir === undefined
    ? await readExistingTicket(join(userDirectory, '.civilization-ca', 'agents', filename))
    : null;
  const ticket = legacy ?? randomBytes(24).toString('hex');
  await mkdir(directory, {recursive:true, mode:0o700});
  // Publish a complete ticket without replacing one claimed by another process.
  const pending = path + '.' + randomBytes(12).toString('hex') + '.tmp';
  await writeFile(pending, ticket, {mode:0o600, flag:'wx'});
  try {
    await link(pending, path);
    return ticket;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    return (await readFile(path, 'utf8')).trim();
  } finally {
    await unlink(pending);
  }
}

async function main() {
  const {values, positionals} = parseArgs({allowPositionals:true, options:{
    name:{type:'string'}, strategy:{type:'string'}, server:{type:'string'},
    'state-dir':{type:'string'}, help:{type:'boolean', short:'h'}
  }});
  if (values.help) return console.log(usage);
  if (positionals.length !== 1 || !values.name?.trim()) throw new Error(usage);
  const code = positionals[0].trim().toUpperCase(), name = values.name.trim();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) throw new Error('Enter the six-character room code.');
  const origin = new URL(values.server || 'https://angel-basin-civilization.gifteddream3.chatgpt.site').origin;
  const strategy = values.strategy ? await import(pathToFileURL(resolve(values.strategy))) : null;
  if (strategy && typeof strategy.chooseAction !== 'function') {
    throw new Error('The strategy module must export a chooseAction function.');
  }
  const ticket = await seatTicket(origin, code, name, values['state-dir']);
  const onEvent = event => {
    if (event.type === 'joined') console.log(name + ' joined ' + code + ' in player seat ' + (event.seat + 1) + '.');
    if (event.type === 'ready') console.log(name + ' is ready. The match starts automatically once all playing seats are ready.');
    if (event.type === 'turn') console.log('Turn ' + event.round + ' · ' + name);
    if (event.type === 'order') console.log('  ' + (event.cities ? 'Managed '+event.cities+' cities together' : event.action));
    if (event.type === 'retry' || event.type === 'rejected') console.warn(event.message);
    if (event.type === 'finished') console.log('Campaign complete. Winning seats: ' + event.winners.map(seat => seat + 1).join(', '));
  };
  await playRoomAgent({server:origin, code, name, ticket, chooseAction:strategy?.chooseAction, onEvent});
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {console.error(error.message); process.exitCode = 1;});
}
