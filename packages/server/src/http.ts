/** Serves the screens and carries messages. It listens on this computer only, and on the home network while somebody is hosting. */
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { hostname, networkInterfaces } from 'node:os';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import type { Logger } from '@bl/shared';
import { WebSocket, WebSocketServer } from 'ws';
import { type Game, Refused } from './game.ts';
import type { Asked } from './protocol.ts';
import { type Link, Room } from './room.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac' };
export interface Site { port: number; room: Room; close(): Promise<void> }
/** screens from outside at one time, and messages from one of them in five seconds */
const LIMIT = { guests: 12, messages: 300, /** a league file, in bytes */ file: 64 * 1024 * 1024 };
const HOME = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/, TUNNEL = /^(utun|tun|tap|wg|ppp|docker|br-|bridge|vmnet|vbox|veth|vethernet|zt)|virtual|vmware|vpn/i;
/** This computer's addresses on the home network. Not those of a VPN or a virtual machine. */
export const homeAddresses = (all = networkInterfaces()): string[] => Object.entries(all).filter(([name]) => !TUNNEL.test(name)).flatMap(([, a]) => a ?? []).filter((a) => a.family === 'IPv4' && !a.internal && HOME.test(a.address)).map((a) => a.address).sort((a, b) => Number(b.startsWith('192.168.')) - Number(a.startsWith('192.168.')));

/** What gets much smaller when it is packed. Pictures and sounds are small already. */
const PACKS = new Set(['.html', '.js', '.css', '.svg', '.json', '.bin']), pack = promisify(gzip);
interface Held { as: string; tag: string; body: Buffer; packed: Buffer | undefined }
/** The files of the screens, read and packed once. `tag` says what is in a file, so a brother's browser keeps it until it really changes, also when the screens are built again. */
export function shelf(): (file: string) => Promise<Held> {
  const all = new Map<string, { as: string; held: Promise<Held> }>();
  return (file) => {
    const s = statSync(file), as = `${s.size}/${s.mtimeMs}`, was = all.get(file); if (was?.as === as) return was.held;
    const held = (async (): Promise<Held> => { const body = await readFile(file), small = PACKS.has(extname(file)) && body.length > 1000 ? await pack(body, { level: 6 }) : undefined; return { as, tag: `"${createHash('sha1').update(body).digest('base64url')}"`, body, packed: small && small.length < body.length * 0.9 ? small : undefined }; })();
    all.set(file, { as, held }); held.catch(() => all.delete(file)); return held;
  };
}

/** The songs in the music folder. Only a name in this list is ever sent from there. */
const songs = (folder: string | undefined): string[] => { try { return folder ? readdirSync(folder).filter((n) => !n.startsWith('.') && TYPES[extname(n).toLowerCase()]?.startsWith('audio/')) : []; } catch { return []; } };

/** Asked under this computer's own name, and by a page that came from here */
const own = (req: IncomingMessage, names: readonly string[]): boolean => { const host = req.headers.host ?? '', from = req.headers.origin; try { return names.includes(new URL(`http://${host}`).hostname) && (!from || new URL(from).host === host); } catch { return false; } };

export function serve(game: Game, pages: string, port: number, log: Logger, addresses: () => string[] = homeAddresses, music?: string): Promise<Site> {
  const held = shelf(), answer = (local: boolean) => (req: IncomingMessage, res: ServerResponse) => {
    let path = '';
    try { path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname); } catch { /* not an address: nothing will be found */ }
    if (local && (path === '/league' || path.startsWith('/league/'))) { league(req, res, path.slice(8)); return; }
    // so the app's Join screen can find this game on the home network and say whose it is
    if (req.method === 'GET' && path === '/who') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ game: 'Brothers League', computer: hostname().replace(/\.(local|lan|home)$/, '') })); return; }
    if (req.method === 'GET' && (path === '/music' || path.startsWith('/music/'))) { song(res, path.slice(7)); return; }
    const file = normalize(join(pages, path === '/' ? 'index.html' : path)), inside = file.startsWith(pages + sep), found = !path ? undefined : inside && existsSync(file) && statSync(file).isFile() ? file : extname(path) ? undefined : join(pages, 'index.html');
    if (req.method !== 'GET' || !found || !existsSync(found)) { res.writeHead(404).end('Not found'); return; }
    held(found).then((h) => {
      // "no-cache" means: ask every time whether it has changed. If not, nothing is sent again.
      const head = { 'cache-control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache', etag: h.tag, vary: 'accept-encoding' };
      if (req.headers['if-none-match']?.includes(h.tag)) { res.writeHead(304, head).end(); return; }
      const packed = /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? '')) ? h.packed : undefined, body = packed ?? h.body;
      res.writeHead(200, { ...head, 'content-type': TYPES[extname(found)] ?? 'application/octet-stream', 'content-length': body.length, ...(packed && { 'content-encoding': 'gzip' }) }).end(body);
    }).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
  };
  const song = (res: ServerResponse, name: string): void => {
    if (!name) { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(songs(music))); return; }
    if (!songs(music).includes(name)) { res.writeHead(404).end('Not found'); return; }
    const file = join(music!, name);
    res.writeHead(200, { 'content-type': TYPES[extname(name).toLowerCase()]!, 'content-length': statSync(file).size, 'cache-control': 'no-cache' });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  };
  /** The file for a brother goes out, and one from a brother comes in. Only for the host's own browser, and never for another website open in it. */
  const league = (req: IncomingMessage, res: ServerResponse, name: string): void => {
    const say = (code: number, x: object) => { res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(x)); };
    if (!own(req, ['localhost', '127.0.0.1'])) { say(403, { error: 'Not from here' }); return; }
    if (req.method === 'GET') {
      const file = game.outFile(name);
      if (!file) { say(404, { error: 'That file is gone' }); return; }
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': statSync(file).size, 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' });
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
      return;
    }
    if (req.method !== 'POST' || name || !req.headers.origin) { say(404, { error: 'Not found' }); return; }
    const parts: Buffer[] = []; let size = 0;
    req.on('data', (b: Buffer) => { size += b.length; if (size <= LIMIT.file) parts.push(b); else parts.length = 0; });
    req.on('error', () => res.destroy());
    req.on('end', () => {
      try { if (size > LIMIT.file) throw new Refused('That file is too big to be a league.'); say(200, { file: room.accept(Buffer.concat(parts)) }); } catch (e) {
        if (!(e instanceof Refused)) log.log('error', 'league file failed', { error: e instanceof Error ? e.stack : String(e) });
        say(400, { error: e instanceof Refused ? e.message : 'The file could not be opened. Nothing on this computer was changed.' });
      }
    });
  };
  const links = new Map<Link, WebSocket>(), doors: { server: Server; sockets: WebSocketServer }[] = [];
  /** One door: a server at one address. The door decides who is at home and who is a guest. */
  const door = (address: string, at: number, local: boolean): Promise<{ server: Server; sockets: WebSocketServer; port: number }> => new Promise((done, fail) => {
    const server = createServer(answer(local)), names = local ? ['localhost', '127.0.0.1'] : [address];
    // another website open in the same browser must not be able to talk to the game, not even under a borrowed name
    const verifyClient = ({ req }: { req: IncomingMessage }) => own(req, names) && (local || [...links.keys()].filter((l) => !l.local).length < LIMIT.guests);
    const sockets = new WebSocketServer({ server, path: '/play', maxPayload: 256 * 1024, verifyClient });
    sockets.on('connection', (c, req) => connect(c, local, req.socket.remoteAddress ?? ''));
    sockets.on('error', () => { /* told by the server below */ });
    server.once('error', fail);
    server.listen(at, address, () => done({ server, sockets, port: (server.address() as { port: number }).port }));
  });
  const shut = async (d: { server: Server; sockets: WebSocketServer }) => {
    // a proper goodbye, so that the last words arrive. Whoever does not answer is cut off.
    const all = [...d.sockets.clients], gone = Promise.all(all.map((c) => new Promise<void>((r) => { if (c.readyState === WebSocket.CLOSED) r(); else { c.once('close', () => r()); c.close(); } })));
    await Promise.race([gone, new Promise((r) => setTimeout(r, 400).unref())]);
    for (const c of all) c.terminate();
    d.sockets.close(); d.server.closeAllConnections(); await new Promise<void>((r) => d.server.close(() => r()));
  };
  let mine = 0;
  const room = new Room(game, {
    open: async () => {
      const at = addresses(), shown: string[] = [];
      if (!at.length) throw new Refused('This computer is not on a home network. Connect to the Wi-Fi and try again.');
      for (const a of at) {
        // the same port at an address that is this computer itself is taken already
        try { const d = await door(a, a === '127.0.0.1' ? 0 : mine, false); doors.push(d); shown.push(`http://${a}:${d.port}`); } catch (e) { log.log('error', 'could not open to the network', { error: String(e) }); }
      }
      if (!shown.length) throw new Refused('The home network did not let the game in. Close other copies of the game and try again.');
      return shown;
    },
    shut: async () => { await Promise.all(doors.splice(0).map(shut)); },
  });
  room.trouble = (e) => log.log('error', 'matchday failed', { error: e instanceof Error ? e.stack : String(e) });
  room.page = () => { try { return readFileSync(join(pages, 'index.html'), 'utf8'); } catch { return undefined; } };
  game.tell = (n, to) => {
    if (n.type === 'problem') log.log('error', n.text, { error: n.detail });
    // the details are for the log, not for the screens
    const data = n.type === 'frames' ? n.data : JSON.stringify(n.type === 'problem' ? { type: n.type, text: n.text } : n);
    for (const [l, c] of links) if (l.seat !== undefined && c.readyState === WebSocket.OPEN && (to === undefined || l.seat === to)) c.send(data);
  };
  function connect(c: WebSocket, local: boolean, from: string): void {
    const send = (x: unknown) => { if (c.readyState === WebSocket.OPEN) c.send(typeof x === 'string' ? x : JSON.stringify(x)); }, link: Link = { local, from, send, close: () => c.close() };
    let since = 0, n = 0;
    links.set(link, c);
    room.join(link);
    c.on('error', () => c.terminate());
    c.on('close', () => { links.delete(link); room.leave(link); });
    c.on('message', async (raw) => {
      if (!local) { const now = Date.now(); if (now - since > 5000) { since = now; n = 0; } if (++n > LIMIT.messages) { c.terminate(); return; } }
      let id = 0;
      try {
        const x = JSON.parse(String(raw)) as { id: number; cmd: keyof Asked; args: never };
        id = x.id;
        send({ id, data: await room.run(link, x.cmd, x.args) });
        if (x.cmd === 'live') { const now = game.catchUp(link.seat); if (now) send({ type: 'live', now, fresh: true }); }
      } catch (e) {
        if (!(e instanceof Refused)) log.log('error', 'command failed', { error: e instanceof Error ? e.stack : String(e) });
        send({ id, error: e instanceof Refused ? e.message : 'Something went wrong. Your last saved matchday is safe.' });
      }
    });
  }
  return door('127.0.0.1', port, true).then((d) => { mine = d.port; return { port: d.port, room, close: async () => { room.close(); await Promise.all([shut(d), ...doors.splice(0).map(shut)]); await game.close(); } }; });
}
