import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cached, call, connect } from '../src/net.ts';

test('menu reads share work until a write or league update, even with replies in flight', async () => {
  const sent: number[] = [];
  let socket: Socket;
  class Socket {
    static OPEN = 1;
    readyState = 1;
    onmessage?: (event: { data: string }) => void;
    constructor() { socket = this; }
    send(text: string) { sent.push(JSON.parse(text).id); }
    receive(message: unknown) { this.onmessage!({ data: JSON.stringify(message) }); }
  }
  const before = globalThis.WebSocket;
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  try {
    Object.defineProperty(globalThis, 'location', { configurable: true, value: { protocol: 'http:', host: 'localhost' } });
    globalThis.WebSocket = Socket as unknown as typeof WebSocket;
    connect();
    const first = call('squad', { club: 1 });
    assert.equal(first, call('squad', { club: 1 }));
    const other = call('squad', { club: 2 });
    assert.notEqual(first, other);
    const write = call('brief', { briefs: [] });
    const next = call('squad', { club: 1 });
    assert.notEqual(first, next);
    assert.equal(sent.length, 4);
    for (const i of [3, 2, 1, 0]) socket!.receive({ id: sent[i], data: [{ id: i }] });
    await Promise.all([first, other, write, next]);
    assert.equal(cached('squad', { club: 1 })?.[0]?.id, 3);
    assert.equal(next, call('squad', { club: 1 }));
    socket!.receive({ type: 'home' });
    assert.equal(cached('squad', { club: 1 }), undefined);
    const failed = call('staff');
    socket!.receive({ id: sent.at(-1), error: 'offline' });
    await assert.rejects(failed, /offline/);
    const retry = call('staff');
    assert.notEqual(retry, failed);
    socket!.receive({ id: sent.at(-1), data: {} });
    await retry;
  } finally {
    globalThis.WebSocket = before;
    if (location) Object.defineProperty(globalThis, 'location', location);
    else Reflect.deleteProperty(globalThis, 'location');
  }
});
