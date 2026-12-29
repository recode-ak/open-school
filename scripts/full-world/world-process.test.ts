import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WorldProcess } from './world-process';

test('погашен сигналом, пока ждём его строку, — ожидание кончается сразу', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'world-process-'));
  const command = ['-e', 'setInterval(() => {}, 1000)'];
  const process = new WorldProcess({ name: 'proc', command, env: {}, cwd });
  const waiting = process.said(/никогда/, 3000);
  await process.stop('SIGKILL');
  await expect(waiting).rejects.toThrow('proc: вышел');
  rmSync(cwd, { recursive: true });
});
