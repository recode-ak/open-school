import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { PolisGate } from './polis-gate';

let polis: Bun.Server<undefined>;
let gate: PolisGate;
let done: string[];

beforeEach(() => {
  done = [];
  polis = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: async (req) => {
      const { uc } = (await req.json()) as { uc: string };
      done.push(
        `${new URL(req.url).pathname} ${uc} ${req.headers.get('x-by')}`,
      );
      return Response.json({ ok: true, value: uc }, { status: 201 });
    },
  });
  gate = new PolisGate();
  gate.lead(`http://127.0.0.1:${polis.port}`);
});

afterEach(() => {
  gate.stop();
  void polis.stop(true);
});

const ask = (uc: string) =>
  fetch(`${gate.url}/api/projects`, {
    method: 'POST',
    headers: { 'x-by': 'school' },
    body: JSON.stringify({ uc }),
  });

describe('PolisGate', () => {
  test('вызов и ответ проходят как есть', async () => {
    const res = await ask('openAppTask');
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, value: 'openAppTask' });
    expect(done).toEqual(['/api/projects openAppTask school']);
  });

  test.each([
    ['request', []],
    ['answer', ['/api/projects openAppTask school']],
  ] as const)(
    'обрыв на «%s»: ответа нет, соседние вызовы проходят, второй раз не рвётся',
    async (side, reached) => {
      let isDown = false;
      const isCut = gate.cut('openAppTask', side, async () => {
        isDown = true;
      });
      expect((await ask('addGoal')).status).toBe(201);
      expect([isCut(), isDown]).toEqual([false, false]);
      done = [];
      const res = await ask('openAppTask');
      expect([res.status, await res.text()]).toEqual([502, '']);
      expect([isCut(), isDown]).toEqual([true, true]);
      expect(done).toEqual([...reached]);
      expect((await ask('openAppTask')).status).toBe(201);
    },
  );

  test('обрывы двух операций ждут каждая своего вызова', async () => {
    const cuts = (['addGoal', 'openAppTask'] as const).map((uc) =>
      gate.cut(uc, 'answer', async () => {}),
    );
    expect((await ask('openAppTask')).status).toBe(502);
    expect(cuts.map((isCut) => isCut())).toEqual([false, true]);
    expect((await ask('addGoal')).status).toBe(502);
    expect(cuts.map((isCut) => isCut())).toEqual([true, true]);
  });

  test('polis лежит — ответа нет', async () => {
    await polis.stop(true);
    expect((await ask('addGoal')).status).toBe(502);
  });

  test('чужая сборка: ответ по протоколу, а содержимого нет', async () => {
    gate.spoil();
    const res = await ask('addGoal');
    expect(await res.json()).toEqual({ ok: true, value: {} });
  });
});
