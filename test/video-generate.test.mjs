import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeBff, nowS, runCli, tempHome, writeAuth } from './helpers.mjs';

let home;
let bff;
const I2V = '/api/async-seedance-video/start-image-to-video';

beforeEach(() => {
  home = tempHome();
  writeAuth(home, { authType: 'oauth', token: 'access-1', refreshToken: 'r1', userId: 'user-1', expiresAt: nowS() + 3600 });
});
afterEach(async () => {
  await bff?.close();
  bff = undefined;
});

test('video generate --end-image sends end_image_url on the seedance i2v route', async () => {
  bff = await fakeBff(() => ({ json: { success: true, data: { jobId: 'vid-1', status: 'queued' } } }));
  const { code, stdout, stderr } = await runCli([
    'video', 'generate', '--provider', 'seedance', '--model', 'gemini-omni-flash-1.2-i2v',
    '--image', 'https://cdn.example/start.jpg', '--end-image', 'https://cdn.example/end.jpg',
    '--duration', '8', '--resolution', '1080p', '--aspect-ratio', '9:16', '-p', 'walks out of frame',
  ]);
  assert.equal(code, 0, stderr);
  assert.equal(JSON.parse(stdout).request_id, 'vid-1');
  const call = bff.calls.find((c) => c.path === I2V);
  assert.equal(call.body.model, 'gemini-omni-flash-1.2-i2v');
  assert.equal(call.body.imageUrl, 'https://cdn.example/start.jpg');
  assert.equal(call.body.end_image_url, 'https://cdn.example/end.jpg');
  assert.equal(call.body.duration, 8);
});

test('video generate without --end-image sends no end_image_url', async () => {
  bff = await fakeBff(() => ({ json: { success: true, data: { jobId: 'vid-2', status: 'queued' } } }));
  const { code } = await runCli(['video', 'generate', '--provider', 'seedance', '--model', 'seedance-2.5', '--reference-image', 'https://cdn.example/a.jpg', '-p', 'x']);
  assert.equal(code, 0);
  const call = bff.calls.find((c) => c.path === I2V);
  assert.equal('end_image_url' in call.body, false);
  assert.deepEqual(call.body.image_urls, ['https://cdn.example/a.jpg']);
});

test('video generate on kling-4.5 with a prompt alone goes to the registry route as text-to-video', async () => {
  bff = await fakeBff(() => ({ json: { success: true, data: { jobId: 'vid-3', status: 'queued' } } }));
  const { code, stderr } = await runCli([
    'video', 'generate', '--provider', 'seedance', '--model', 'kling-4.5',
    '--duration', '10', '--resolution', '1080p', '--aspect-ratio', '16:9', '-p', 'a tram climbs a hill',
  ]);
  assert.equal(code, 0, stderr);
  const call = bff.calls.find((c) => c.path === I2V);
  assert.equal(call.body.model, 'kling-4.5');
  assert.equal(call.body.duration, 10);
  assert.equal(call.body.resolution, '1080p');
  assert.equal('imageUrl' in call.body, false);
  assert.equal('end_image_url' in call.body, false);
});

test('video generate on happywan sends a last frame that has no first frame', async () => {
  bff = await fakeBff(() => ({ json: { success: true, data: { jobId: 'vid-4', status: 'queued' } } }));
  const { code, stderr } = await runCli([
    'video', 'generate', '--provider', 'seedance', '--model', 'happywan-prime',
    '--end-image', 'https://cdn.example/end.jpg', '--resolution', '4k', '-p', 'the tram arrives',
  ]);
  assert.equal(code, 0, stderr);
  const call = bff.calls.find((c) => c.path === I2V);
  assert.equal(call.body.model, 'happywan-prime');
  assert.equal(call.body.end_image_url, 'https://cdn.example/end.jpg');
  assert.equal(call.body.resolution, '4k');
  assert.equal('imageUrl' in call.body, false);
});

test('video generate refuses --end-image with no first frame on a model that needs one, before any request', async () => {
  bff = await fakeBff(() => ({ json: { success: true, data: { jobId: 'vid-5', status: 'queued' } } }));
  for (const model of ['seedance-2.5', 'kling-4.5']) {
    const { code, stderr } = await runCli([
      'video', 'generate', '--provider', 'seedance', '--model', model,
      '--end-image', 'https://cdn.example/end.jpg', '-p', 'the tram arrives',
    ]);
    assert.equal(code, 2, model);
    assert.match(stderr, /--end-image needs --image/);
  }
  assert.equal(bff.calls.filter((c) => c.path === I2V).length, 0);
});

test('video generate keeps sending --end-image next to references, for the route to judge', async () => {
  bff = await fakeBff(() => ({ json: { success: true, data: { jobId: 'vid-6', status: 'queued' } } }));
  const { code, stderr } = await runCli([
    'video', 'generate', '--provider', 'seedance', '--model', 'muse-video-2',
    '--reference-image', 'https://cdn.example/a.jpg', '--end-image', 'https://cdn.example/end.jpg', '-p', 'walks in',
  ]);
  assert.equal(code, 0, stderr);
  const call = bff.calls.find((c) => c.path === I2V);
  assert.equal(call.body.end_image_url, 'https://cdn.example/end.jpg');
  assert.deepEqual(call.body.image_urls, ['https://cdn.example/a.jpg']);
});

test('the default wait is longer for the slow models only', async () => {
  const { defaultWaitTimeoutMs } = await import('../dist/commands/video.js');
  assert.equal(defaultWaitTimeoutMs('happywan'), 1_800_000);
  assert.equal(defaultWaitTimeoutMs('happywan-prime'), 1_200_000);
  for (const model of ['seedance-2.5', 'kling-4.5', 'muse-video-2', 'kling-4.0', undefined]) {
    assert.equal(defaultWaitTimeoutMs(model), 900_000);
  }
});
