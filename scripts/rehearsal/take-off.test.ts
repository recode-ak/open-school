import { afterEach, describe, expect, it, setDefaultTimeout } from 'bun:test';
import { DATA_FILES, RoundsMovedMark } from '@o-scl/assembly';
import { ReviseAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { useTempDir } from 'dmg-core/testing';
import { LIVE_POLIS_TIMEOUT_MS } from '../rounds-move/live-polis.test-kit';
import { MovedWorld } from '../rounds-move/moved-world.test-kit';
import type { CallPolis } from '../rounds-move/rounds-move.types';
import { memoryIo } from '../script-io.test-kit';
import { ReviewTakeOff } from './take-off';

// Последний шаг чистового прогона: сняли перенесённый отзыв — назад не пускает.

setDefaultTimeout(LIVE_POLIS_TIMEOUT_MS);

const dir = useTempDir('rehearsal-take-off-');
let started: MovedWorld | undefined;
afterEach(async () => {
  await started?.polis.stop();
  started = undefined;
});

/** Мир, где перенос закончен, и команда над ним: что спросила у polis. */
const start = async () => {
  const world = await MovedWorld.start(dir());
  started = world;
  await Bun.write(dir().file(DATA_FILES.member), '[]');
  const calls: unknown[] = [];
  const run = async (
    { url = world.url, live = [] }: { url?: string; live?: string[] } = {},
    args = [world.dbDir, '--polis', url],
  ) => {
    const { io, out, err } = memoryIo();
    const polis = (): CallPolis => (uc, input, caller) => {
      calls.push(uc);
      return world.call(uc, input, caller);
    };
    const code = await ReviewTakeOff.run(args, { io, polis, live });
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  return { world, run, calls };
};
const revisions = (calls: readonly unknown[]) =>
  calls.filter((uc) => uc === ReviseAnswerUcDef).length;

describe('ReviewTakeOff', () => {
  it('снял один отзыв: plan называет круг, back и отмена отказывают', async () => {
    const { world, run, calls } = await start();
    const { code, out, err } = await run();
    expect({ code, err }).toEqual({ code: 0, err: '' });
    expect(revisions(calls)).toBe(1);
    // Номер круга — и больше ничего: ни слов, ни людей
    const [, roundId = ''] =
      /^Снят отзыв, круг: ([\da-f-]{36})$/.exec(out) ?? [];

    const before = await world.plan();
    expect(before.code).toBe(0);
    expect(before.out).toContain('тронутых людьми: 1');
    expect(before.out).toContain(`${roundId} — слова, дни слов, ответ тронут`);
    const back = await world.back();
    expect(back).toMatchObject({ code: 1, asked: [] });
    expect(back.err).toContain(roundId);
    expect(await world.polis.undo()).toEqual({
      removed: 0,
      touched: [roundId],
    });
    expect(await world.plan()).toEqual(before);
  });

  it('повтор второго отзыва не снимает', async () => {
    const { run, calls } = await start();
    const { out } = await run();
    const again = await run();

    expect(again).toMatchObject({ code: 0, err: '' });
    expect(again.out).toBe(out.replace('Снят отзыв', 'Отзыв уже снят'));
    expect(revisions(calls)).toBe(1);
  });

  describe('отказ — до первого слова к polis', () => {
    it('рабочий каталог', async () => {
      const { world, run, calls } = await start();
      const { code, err } = await run({ live: [world.dbDir] });
      expect({ code, calls }).toEqual({ code: 1, calls: [] });
      expect(err).toContain('рабочий каталог');
    });

    it.each([
      'http://127.0.0.1:4530',
      'http://localhost:4630',
      'http://10.0.0.5:4630',
    ])('polis не пробный: %s', async (url) => {
      const { run, calls } = await start();
      const { code, err } = await run({ url });
      expect({ code, calls }).toEqual({ code: 2, calls: [] });
      expect(err).toContain('только пробный');
    });

    it('переносили не в этот polis', async () => {
      const { run, calls } = await start();
      const { code, err } = await run({ url: 'http://127.0.0.1:4631' });
      expect({ code, calls }).toEqual({ code: 1, calls: [] });
      expect(err).toContain('Переносили в другой polis');
    });

    it('отметки нет: шаг начат не с того', async () => {
      const { world, run, calls } = await start();
      await new RoundsMovedMark(world.dbDir).remove();
      const { code, err } = await run();
      expect({ code, calls }).toEqual({ code: 1, calls: [] });
      expect(err).toContain('Отметки о переносе нет');
    });

    it('лишнее в вызове', async () => {
      const { world, run, calls } = await start();
      const args = [world.dbDir, '--polis', world.url, '--minutes', '7'];
      expect((await run({}, args)).code).toBe(2);
      expect(calls).toEqual([]);
    });
  });

  it('снимать нечего — отказ', async () => {
    const { world, run, calls } = await start();
    await world.polis.undo();
    const { code, err } = await run();
    expect(code).toBe(1);
    expect(err).toContain('Перенесённого отзыва в polis нет');
    expect(revisions(calls)).toBe(0);
  });
});
