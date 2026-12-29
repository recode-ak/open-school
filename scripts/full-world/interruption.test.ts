import { expect, test } from 'bun:test';
import { join } from 'node:path';

/** Процесс, который после первой просьбы не гаснет: уборка зависла. */
const STUCK = `
  const { Interruption } = await import(${JSON.stringify(join(import.meta.dir, 'interruption.ts'))});
  const signal = Interruption.listen();
  signal.addEventListener('abort', () => console.log('просьба'));
  setInterval(() => {}, 1000);
  console.log('готов');
`;

test('повтор сразу — та же просьба, позже — выход, не дожидаясь уборки', async () => {
  const proc = Bun.spawn([process.execPath, '-e', STUCK], { stdout: 'pipe' });
  const lines = proc.stdout.pipeThrough(new TextDecoderStream()).getReader();
  expect((await lines.read()).value).toContain('готов');
  proc.kill('SIGINT');
  proc.kill('SIGINT');
  expect((await lines.read()).value).toBe('просьба\n');
  await Bun.sleep(1200);
  expect(proc.exitCode).toBe(null);
  proc.kill('SIGINT');
  expect(await proc.exited).toBe(130);
});

test('закрыт терминал — такая же просьба, как Ctrl+C', async () => {
  const proc = Bun.spawn([process.execPath, '-e', STUCK], { stdout: 'pipe' });
  const lines = proc.stdout.pipeThrough(new TextDecoderStream()).getReader();
  expect((await lines.read()).value).toContain('готов');
  proc.kill('SIGHUP');
  expect((await lines.read()).value).toBe('просьба\n');
  proc.kill('SIGKILL');
});
