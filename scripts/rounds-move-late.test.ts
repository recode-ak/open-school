import { afterEach, describe, expect, it, setDefaultTimeout } from 'bun:test';
import { DATA_FILES, RoundsMovedMark } from '@o-scl/assembly';
import { WishJsonRepo } from '@o-scl/be-wish';
import { useTempDir } from 'dmg-core/testing';
import { LIVE_POLIS_TIMEOUT_MS } from './rounds-move/live-polis.test-kit';
import { MovedWorld } from './rounds-move/moved-world.test-kit';
import {
  COURSE,
  oldWindow,
  person,
  TEST_COURSE,
} from './rounds-move/rounds-move.test-kit';
import type { OldRecords } from './rounds-move/rounds-move.types';
import { WaitingWishes } from './rounds-move/waiting-wishes';

// Отметка стоит, а новая версия не запустилась: прежний бот поднялся и писал своё.

setDefaultTimeout(LIVE_POLIS_TIMEOUT_MS);

const dir = useTempDir('rounds-move-late-');
let started: MovedWorld | undefined;
afterEach(async () => {
  await started?.polis.stop();
  started = undefined;
});
const start = async () => {
  started = await MovedWorld.start(dir());
  return started;
};
const mark = () => new RoundsMovedMark(dir().path).read();

/** Человек продолжил на прежней версии анкету, которую уже перенесли открытой. */
const answered = (records: OldRecords, at: number): OldRecords => ({
  ...records,
  questionnaires: records.questionnaires.map((it) =>
    it.status === 'in_progress'
      ? {
          ...{ ...it, updatedAt: at },
          answers: [
            ...it.answers,
            { questionCode: 'base_days', answerCode: 'mon', answeredAt: at },
          ],
        }
      : it,
  ),
});
/** Прежняя версия открыла окно отзывов. */
const opened = (records: OldRecords, createdAt: number): OldRecords => ({
  ...records,
  windows: [...records.windows, oldWindow('новое', 'ушедший', { createdAt })],
});

describe('повтор mark', () => {
  it('ничего не изменилось — сходится, отметка та же', async () => {
    const world = await start();
    const was = await mark();
    const { code, out, err, asked } = await world.mark();

    expect({ code, err, asked }).toEqual({ code: 0, err: '', asked: [] });
    expect(out).toContain('Расхождений: 0');
    expect(out).toContain('уже стоит, и всё с ней сходится');
    expect(await mark()).toEqual(was);
  });

  it.each([
    ['дописала анкету', answered, 'файл не равен прежним записям'],
    ['открыла окно', opened, 'окно ещё открыто'],
  ])('прежняя версия %s — отказ и что делать', async (_, edit, why) => {
    const world = await start();
    const was = await mark();
    await world.oldVersion(edit);
    const { code, err } = await world.mark();

    expect(code).toBe(1);
    expect(err).toContain(why);
    expect(err).toContain('отменить перенос в polis, снять отметку');
    expect(await mark()).toEqual(was);
  });

  it('отметка о другом polis — отказ', async () => {
    const world = await start();
    const was = await mark();
    await new RoundsMovedMark(world.dbDir).remove();
    const polisUrl = 'http://127.0.0.1:1';
    if (was) await new RoundsMovedMark(world.dbDir).place({ ...was, polisUrl });
    for (const step of [world.mark(), world.plan()]) {
      const { code, err } = await step;
      expect(code).toBe(1);
      expect(err).toBe(`Переносили в другой polis: ${polisUrl}`);
    }
  });
});

describe('прежний бот поднялся после отметки', () => {
  it('back и plan не говорят, что касались на новой версии', async () => {
    const world = await start();
    await world.oldVersion(answered);
    const { roundId } = MovedWorld.goingOn();
    const back = await world.back();

    expect(back).toMatchObject({ code: 1, asked: [] });
    expect(back.err).toContain('Прежняя версия писала после отметки');
    expect(back.err).toContain(roundId);
    expect(back.err).not.toContain('на новой версии');
    const { code, out } = await world.plan();
    expect(code).toBe(0);
    expect(out).toContain('тронутых людьми: 0');
    expect(out).toContain('записей: 1; перенесённых среди них: 1');
  });

  it('отмена, unmark и всё с выгрузки — дописанное доезжает', async () => {
    const world = await start();
    await world.oldVersion(answered);
    await world.polis.undo();
    expect(await world.unmark()).toMatchObject({ code: 0, err: '' });
    expect(await mark()).toBeUndefined();

    await world.move();
    expect(await world.check()).toMatchObject({ code: 0, err: '' });
    expect((await mark())?.numbers.answers).toBe(32);
  });

  it('открытое прежнее окно отметку не держит', async () => {
    const world = await start();
    await world.oldVersion(opened);
    await world.polis.undo();
    expect((await world.plan()).err).toContain('окно ещё открыто');
    expect(await world.unmark()).toMatchObject({ code: 0, err: '' });
    expect(await mark()).toBeUndefined();
  });
});

describe('ждущие желания, чья прежняя анкета кончилась', () => {
  const DAY = 86_400_000;
  const line = (out: string) =>
    out.split('\n').find((it) => it.startsWith('Ждущих желаний'));

  it('законченные и прерванные — порознь; новое, решённое и идущее — нет', async () => {
    const world = await start();
    expect(line((await world.check()).out)).toBe(
      'Ждущих желаний с кончившейся анкетой: законченных — 0, прерванных — 0',
    );
    const course = { target: { kind: 'course', courseId: COURSE } } as const;
    await world.addWish('студент');
    await world.addWish('передумавший', course);
    await world.addWish('сомневающаяся', course);
    // Чужой курс, решённое желание и выраженное позже анкеты
    await world.addWish('желающая', {
      target: { kind: 'course', courseId: TEST_COURSE },
    });
    await world.addWish('желающий', { ...course, status: 'confirmed' });
    const { out } = await world.check();
    expect(line(out)).toBe(
      'Ждущих желаний с кончившейся анкетой: законченных — 1, прерванных — 1',
    );

    await world.editWishes((rows) =>
      rows.map((row) =>
        row.userId === person('студент')
          ? { ...row, createdAt: Date.now() + DAY }
          : row,
      ),
    );
    expect(line((await world.check()).out)).toContain('законченных — 0');
  });

  it('новая анкета того же курса ещё идёт — желание ждёт её', async () => {
    const world = await start();
    const going = MovedWorld.goingOn();
    await world.addWish('сомневающаяся', {
      target: { kind: 'course', courseId: COURSE },
    });
    const wishes = new WaitingWishes(
      new WishJsonRepo(dir().file(DATA_FILES.wish)),
    );
    const at = Date.now() + DAY;
    const closed = {
      ...going,
      closed: { at, by: 'app' as const, reason: 'cancelled' },
    };
    const none = { finished: 0, abandoned: 0 };

    expect(await wishes.ended({ rounds: [closed] })).toEqual({
      ...{ finished: 0, abandoned: 1 },
    });
    expect(await wishes.ended({ rounds: [closed, going] })).toEqual(none);
  });
});
