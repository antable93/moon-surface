import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installEmbedControls } from '../js/embed-controls.js';

test('the parent bridge holds and releases forward movement without accepting arbitrary keys', () => {
  const oldWindow = globalThis.window;
  const messages = [];
  let receive;
  const parent = { postMessage: (data, origin) => messages.push({ data, origin }) };
  globalThis.window = {
    parent,
    addEventListener(type, handler) { assert.equal(type, 'message'); receive = handler; },
  };
  try {
    const controls = installEmbedControls('http://localhost:5187');
    assert.deepEqual(messages, [{
      data: { type: 'moon-surface:controls-ready' }, origin: 'http://localhost:5187',
    }]);
    const send = (data, origin = 'http://localhost:5187', source = parent) => receive({ data, origin, source });
    const down = { type: 'moon-surface:key', code: 'KeyW', pressed: true };
    send(down, 'https://untrusted.example');
    send(down, 'http://localhost:5187', {});
    send({ ...down, code: 'KeyH' });
    send({ ...down, pressed: 'true' });
    send(null);
    assert.equal(controls.forward, false, 'untrusted or malformed messages cannot move the camera');
    send(down);
    assert.equal(controls.forward, true);
    send({ ...down, pressed: false });
    assert.equal(controls.forward, false, 'Pause and takeoff release forward movement');
    send(down);
    assert.equal(controls.forward, true, 'Continue restores forward movement');
    send({ type: 'moon-surface:hello' });
    assert.equal(messages.length, 2, 'the ready handshake can be replayed after page load');
  } finally {
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
  }
});

test('standalone pages and embeds without an explicit parent origin do not install controls', () => {
  const oldWindow = globalThis.window;
  globalThis.window = { addEventListener() { assert.fail('unexpected bridge listener'); } };
  try {
    globalThis.window.parent = globalThis.window;
    assert.equal(installEmbedControls('https://example.com').forward, false);
    globalThis.window.parent = {};
    assert.equal(installEmbedControls(null).forward, false);
  } finally {
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
  }
});

test('invalid parent origins are rejected and explicitly reported', () => {
  const oldWindow = globalThis.window;
  const oldError = console.error;
  const errors = [];
  globalThis.window = { parent: {}, addEventListener() { assert.fail('unexpected bridge listener'); } };
  console.error = (...args) => errors.push(args);
  try {
    for (const origin of ['not-a-url', 'null', 'file://', 'https://example.com/path']) {
      assert.equal(installEmbedControls(origin).forward, false);
    }
    assert.equal(errors.length, 4);
  } finally {
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
    console.error = oldError;
  }
});
