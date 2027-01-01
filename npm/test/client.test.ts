import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { Client } from '../src/client.ts';

/** Answers every request the same way and passes the address to the function. */
async function serve(status: number, body: string, run: (url: string) => Promise<void>): Promise<void> {
  const server = createServer((request, response) => {
    response.writeHead(status, { Location: '/elsewhere' }).end(body.replace('PATH', request.url ?? ''));
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  try {
    await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    server.close();
  }
}

test('the client needs a token', async () => {
  const { GH_TOKEN, GITHUB_TOKEN } = process.env;
  Reflect.deleteProperty(process.env, 'GH_TOKEN');
  Reflect.deleteProperty(process.env, 'GITHUB_TOKEN');
  try {
    await assert.rejects(new Client().get('user'), /GH_TOKEN/);
  } finally {
    Object.assign(process.env, Object.fromEntries(
      Object.entries({ GH_TOKEN, GITHUB_TOKEN }).filter(([, value]) => value !== undefined),
    ));
  }
});

test('an unreachable server is an error', async () => {
  await assert.rejects(
    new Client({ token: 'unused', url: 'http://127.0.0.1:1' }).get('user'), /GitHub could not be reached: ./,
  );
});

test('the answer is parsed', async () => {
  await serve(200, '{"path":"PATH"}', async (url) => {
    assert.deepEqual(await new Client({ token: 'unused', url }).get('user'), { path: '/user' });
  });
});

test('a refusal is explained', async () => {
  await serve(422, '{"message":"Validation Failed","errors":["one",{"message":"two"},{}]}', async (url) => {
    await assert.rejects(new Client({ token: 'unused', url }).post({ path: 'pulls', payload: {} }), {
      message: 'GitHub answered 422: Validation Failed - one - two',
    });
  });
});

test('redirects are not followed', async () => {
  await serve(301, 'moved', async (url) => {
    await assert.rejects(new Client({ token: 'unused', url }).patch({ path: 'pulls/1', payload: {} }), {
      message: 'GitHub answered 301 without JSON',
    });
  });
});
