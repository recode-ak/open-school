import { afterEach, describe, expect, test } from 'bun:test';
import { Outbound } from './outbound';

let outbound: Outbound;
afterEach(() => outbound.stop());

const KNOCKS = `
  for (const url of ['https://a.invalid/', 'http://b.invalid/x']) {
    await fetch(url).then((it) => console.log(it.status), () => console.log('закрыто'));
  }`;

describe('Outbound', () => {
  test('наружу хода нет, попытка записана — кто и куда', async () => {
    outbound = new Outbound();
    const proc = Bun.spawn([process.execPath, '-e', KNOCKS], {
      env: outbound.env('polis'),
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'ignore',
    });
    const said = await new Response(proc.stdout).text();
    expect(said.trim().split('\n')).toHaveLength(2);
    expect(said).not.toContain('200');
    expect([...outbound.attempts]).toEqual([
      'polis → a.invalid:443',
      'polis → b.invalid:80',
    ]);
  });
});
