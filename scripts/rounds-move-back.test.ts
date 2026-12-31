import { afterEach, describe, expect, it, setDefaultTimeout } from 'bun:test';
import { RoundsMovedMark, TEST_SCHOOL } from '@o-scl/assembly';
import { TestOpenSchoolApp } from '@o-scl/assembly/testing';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  PeerReviewModuleDef,
  SayOwnReviewWordUcDef,
  WriteReviewUcDef,
} from '@o-scl/domain/peer-review/contract';
import {
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import {
  CloseRoundUcDef,
  ListRoundsUcDef,
  QuestionnairesModuleDef,
  ReviseAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type AnyModuleDef, type Command, UserCaller } from 'dmg-core';
import { expectOk, testTrace, testUuid, useTempDir } from 'dmg-core/testing';
import { PolisLink } from './polis-link';
import { LIVE_POLIS_TIMEOUT_MS } from './rounds-move/live-polis.test-kit';
import { MovedWorld, rounds, SECRET } from './rounds-move/moved-world.test-kit';
import {
  day,
  MENTOR,
  person,
  SCHOOL_POLIS,
} from './rounds-move/rounds-move.test-kit';

// Возврат с настоящим polis: новые круги, задачи и ответы — его операциями.

setDefaultTimeout(LIVE_POLIS_TIMEOUT_MS);

const dir = useTempDir('rounds-move-back-');
let started: MovedWorld | undefined;
afterEach(async () => {
  await started?.polis.stop();
  started = undefined;
});
/** Перенесено, отметка стоит, новая версия работает. */
const start = async () => {
  started = await MovedWorld.start(dir());
  return started;
};

describe('rounds-move plan', () => {
  it('после переноса терять нечего', async () => {
    const world = await start();
    const { code, out, err } = await world.plan();

    expect({ code, err }).toEqual({ code: 0, err: '' });
    expect(out.split('\n')).toEqual([
      'Новых кругов: 0 — окон 0, анкет 0; открытых: 0',
      'В них законченных ответов: 0, начатых и не законченных: 0',
      'Желаний, которые ждут новый круг: 0',
      'Открытых дел новых видов: 0',
      'Перенесённых кругов: 10, тронутых людьми: 0',
    ]);
  });

  it('новое сосчитано, слов нет, не изменилось ничего', async () => {
    const world = await start();
    await world.started('открыл');
    const begun = await world.started('начал');
    await world.begin('начал', begun.askedId);
    const done = await world.started('закончил');
    await world.finish('закончил', done.askedId);
    const before = await world.rawWishes();
    const { code, out } = await world.plan();

    expect(code).toBe(0);
    expect(out.split('\n').slice(0, 4)).toEqual([
      'Новых кругов: 3 — окон 0, анкет 3; открытых: 2',
      'В них законченных ответов: 1, начатых и не законченных: 1',
      'Желаний, которые ждут новый круг: 3',
      'Открытых дел новых видов: 2',
    ]);
    expect(out).not.toContain(SECRET);
    expect(await world.rawWishes()).toBe(before);
    expect(await world.isClosed(begun.roundId)).toBe(false);
  });
});

describe('rounds-move back', () => {
  it('открытые закрыты, желания решены, повтор ничего не меняет', async () => {
    const world = await start();
    const open = await world.started('открыл');
    const begun = await world.started('начал');
    await world.begin('начал', begun.askedId);
    const done = await world.started('закончил');
    await world.finish('закончил', done.askedId);

    const none = await world.back();
    expect(none).toMatchObject({ code: 1, asked: [] });
    expect(none.err).toContain('--finished 1');
    expect((await world.back(['--finished', '2'])).code).toBe(1);
    expect(await world.isClosed(open.roundId)).toBe(false);

    const { code, out, err } = await world.back(['--finished', '1']);
    expect({ code, err }).toEqual({ code: 0, err: '' });
    expect(out).toContain('Закрыто кругов: 2');
    expect(out).toContain('Желаний снято: 2, закреплено: 1');
    expect(await world.isClosed(open.roundId)).toBe(true);
    expect(await world.isClosed(begun.roundId)).toBe(true);
    expect(await world.wishes('открыл')).toEqual(['abandoned']);
    expect(await world.wishes('начал')).toEqual(['abandoned']);
    expect(await world.wishes('закончил')).toEqual(['confirmed']);
    expect(await new RoundsMovedMark(world.dbDir).read()).toBeDefined();

    const settled = await world.rawWishes();
    const again = await world.back(['--finished', '1']);
    expect(again).toMatchObject({ code: 0, asked: [] });
    expect(again.out).toContain('Возвращать нечего');
    expect(await world.rawWishes()).toBe(settled);
  });

  it('«нет», молчание и вызов без --write не пишут ничего', async () => {
    const world = await start();
    const { roundId } = await world.started('открыл');
    expect((await world.back([], { answers: ['нет'] })).code).toBe(1);
    expect((await world.back([], {})).code).toBe(1);
    expect((await world.run(['back', '--polis', world.url])).code).toBe(1);
    expect(await world.isClosed(roundId)).toBe(false);
    expect(await world.wishes('открыл')).toEqual(['pending']);
  });

  it('оборвался посреди — повтор доделывает', async () => {
    const world = await start();
    await world.started('открыл');
    await world.started('начал');
    let closes = 0;
    const { code, err } = await world.back([], {
      answers: ['да'],
      over: (real) => async (uc, input, caller) => {
        if (uc === (CloseRoundUcDef as unknown) && ++closes === 2) {
          return { ok: false, error: { code: 'SERVICE_UNAVAILABLE' } } as never;
        }
        return real(uc, input, caller);
      },
    });
    expect(code).toBe(1);
    expect(err).toContain('SERVICE_UNAVAILABLE');
    expect(await world.back()).toMatchObject({ code: 0 });
    expect(await world.wishes('открыл')).toEqual(['abandoned']);
    expect(await world.wishes('начал')).toEqual(['abandoned']);
  });

  it('круги закрылись, а до желаний не дошло — повтор решает их', async () => {
    const world = await start();
    const { roundId } = await world.started('открыл');
    let isClosed = false;
    const { code } = await world.back([], {
      answers: ['да'],
      over: (real) => async (uc, input, caller) => {
        if (isClosed) {
          return { ok: false, error: { code: 'SERVICE_UNAVAILABLE' } } as never;
        }
        isClosed = uc === (CloseRoundUcDef as unknown);
        return real(uc, input, caller);
      },
    });
    expect(code).toBe(1);
    expect(await world.isClosed(roundId)).toBe(true);
    expect(await world.wishes('открыл')).toEqual(['pending']);

    expect((await world.back()).out).toContain('Желаний снято: 1');
    expect(await world.wishes('открыл')).toEqual(['abandoned']);
  });

  it('круг в желании не записан — закрытый всё равно его не дождётся', async () => {
    const world = await start();
    await world.started('открыл', { roundId: undefined });
    expect((await world.plan()).out).toContain('ждут новый круг: 1');
    expect((await world.back()).code).toBe(0);
    expect(await world.wishes('открыл')).toEqual(['abandoned']);
  });

  it('желание, которое ждёт перенесённую анкету, остаётся ждать', async () => {
    const world = await start();
    const { roundId } = MovedWorld.goingOn();
    await world.started('открыл', { roundId });
    const { code, out } = await world.back();
    expect(code).toBe(0);
    expect(out).toContain('Желаний снято: 0, закреплено: 0');
    expect(await world.wishes('открыл')).toEqual(['pending']);
  });

  it('круга, которого ждёт желание, в polis нет — отказ до записи', async () => {
    const world = await start();
    const { roundId } = await world.started('открыл');
    await world.started('потерял', { roundId: testUuid('нет такого') });
    const { code, err, asked } = await world.back();
    expect({ code, asked }).toEqual({ code: 1, asked: [] });
    expect(err).toContain(testUuid('желание:потерял'));
    expect(err).toContain('снимка');
    expect(await world.isClosed(roundId)).toBe(false);
  });

  it('перенесённую анкету закончили на новой версии — отказ словами', async () => {
    const world = await start();
    const { roundId, asked } = MovedWorld.goingOn();
    const [{ askedId, personId } = { askedId: '', personId: '' }] = asked;
    await world.say(personId, askedId, { base_time: { options: ['18_20'] } });
    const { code, err } = await world.back();
    expect(code).toBe(1);
    expect(err).toContain(roundId);
    expect(err).toContain('позовёт заново');
    expect((await world.plan()).out).toContain('тронутых людьми: 1');
  });

  it('отметки нет или она о другом polis — отказ', async () => {
    const world = await start();
    const mark = new RoundsMovedMark(world.dbDir);
    const was = await mark.read();
    await mark.remove();
    expect((await world.back()).err).toContain('Отметки о переносе нет');
    if (was) await mark.place({ ...was, polisUrl: 'http://127.0.0.1:1' });
    const other = await world.back();
    expect(other).toMatchObject({ code: 1, asked: [] });
    expect(other.err).toContain('http://127.0.0.1:1');
  });

  it('кругов больше страницы — закрыты все', async () => {
    const world = await start();
    const people = Array.from({ length: 52 }, (_, n) => `человек ${n}`);
    for (const name of people) await world.started(name, null);
    const { code, out } = await world.back();
    expect(code).toBe(0);
    expect(out).toContain('Закрыто кругов: 52');
    const left = expectOk(await world.call(ListRoundsUcDef, { open: true }));
    expect(left.items).toHaveLength(1);
  });
});

/** Перенесённый закрытый круг, где ментор написал о студенте. */
const reviewed = () => {
  const student = person('студент');
  const round = rounds.find(({ refs }) => refs?.subjectId === student);
  const mine = round?.asked.find(({ personId }) => personId === MENTOR);
  if (!round?.closed || !mine) throw new Error('в образце нет круга отзывов');
  return { roundId: round.roundId, askedId: mine.askedId, student };
};

/** Действие человека в школе новой версии: боевая сборка, polis — по HTTP. */
const act = async (
  world: MovedWorld,
  uuid: string,
  command: Command,
  module: AnyModuleDef = PeerReviewModuleDef,
) => {
  world.polis.setNow(day(91));
  const { app, bus } = new TestOpenSchoolApp(
    world.dbDir,
    { polis: { ...TEST_SCHOOL.polis, id: SCHOOL_POLIS } },
    {
      openPolis: { url: world.url, app: SCHOOL_APP },
      clock: () => day(91),
    },
  );
  const by = new UserCaller(openSchoolSubject({ uuid }));
  const res = await app.apiApp.dispatch(
    ...([module, command as never, by, testTrace()] as const),
  );
  expect(expectOk(res)).toMatchObject({ changed: true });
  await bus.delivered();
};

describe('перенесённый отзыв тронули на новой версии', () => {
  const { roundId, askedId, student } = reviewed();
  const edit = WriteReviewUcDef.command({
    ...{ askedId, recipientId: student, text: `Уточню: ${SECRET}` },
  });
  // Школа не снимает, но polis снять даёт
  const takeOff = ReviseAnswerUcDef.command({
    ...{ askedId, part: 'student', personId: student, question: 'text' },
    said: null,
  });

  it.each([
    [
      'исправили',
      MENTOR,
      edit,
      'слова, дни слов, ответ тронут',
      PeerReviewModuleDef,
    ],
    [
      'сняли мимо школы',
      MENTOR,
      takeOff,
      'слова, дни слов, ответ тронут',
      QuestionnairesModuleDef,
    ],
    [
      'ответили на отзывы',
      student,
      SayOwnReviewWordUcDef.command({ roundId, text: SECRET }),
      'есть своё слово',
      PeerReviewModuleDef,
    ],
  ])(
    '%s — plan называет круг, back и отмена в polis отказывают',
    async (_, who, command, why, module) => {
      const world = await start();
      const open = await world.started('открыл');
      await act(world, who, command, module);

      const { code, out } = await world.plan();
      expect(code).toBe(0);
      expect(out).toContain('Перенесённых кругов: 10, тронутых людьми: 1');
      expect(out).toContain(`  ${roundId} — ${why}`);
      expect(out).not.toContain(SECRET);

      const back = await world.back();
      expect(back).toMatchObject({ code: 1, asked: [] });
      expect(back.err).toContain('Перенесённых касались на новой версии');
      expect(back.err).toContain(roundId);
      expect(await world.isClosed(open.roundId)).toBe(false);
      expect(await world.wishes('открыл')).toEqual(['pending']);

      const undone = await world.polis.undo();
      expect(undone).toEqual({ removed: 0, touched: [roundId] });
    },
  );
});

describe('rounds-move unmark', () => {
  const mark = () => new RoundsMovedMark(dir().path).read();

  it('открытый круг, перенесённое, дело — каждое держит отметку', async () => {
    const world = await start();
    await world.started('открыл');
    const all = await world.unmark();
    expect(all).toMatchObject({ code: 1, asked: [] });
    expect(all.err).toContain('открытых новых кругов: 1');
    expect(all.err).toContain('перенесённых кругов: 10');
    expect(all.err).toContain('открытых дел новых видов: 1');
    expect(all.err).toContain('желаний, которые ждут новый круг: 1');

    await world.back();
    await world.polis.undo();
    expect((await world.unmark(['нет'])).code).toBe(1);
    expect(await mark()).toBeDefined();
    const closed = await world.unmark();
    expect(closed).toMatchObject({ code: 0, err: '' });
    expect(await mark()).toBeUndefined();
    expect((await world.unmark()).out).toContain('Отметки уже нет');
  });

  it('круг закрыт, а дело в polis отстало — отметка стоит', async () => {
    const world = await start();
    await world.polis.undo();
    const { call: tasks } = new PolisLink(world.url, ProjectsModuleDef, 'test');
    const [kind, key] = ['peer-review.left', testUuid('дело')];
    const personIds = [person('ментор')];
    const about = { polisId: SCHOOL_POLIS, text: 'Отзыв', refs: {}, personIds };
    expectOk(await tasks(OpenAppTaskUcDef, { kind, key, ...about }));
    const { code, err } = await world.unmark();
    expect(code).toBe(1);
    expect(err).toBe('Рано, в polis ещё есть — открытых дел новых видов: 1');
    expect(await mark()).toBeDefined();
  });

  it('назад после отмены в polis — повтор не принимает её за потерю', async () => {
    const world = await start();
    await world.started('открыл');
    await world.back();
    await world.polis.undo();
    expect(await world.back()).toMatchObject({ code: 0, asked: [] });
  });
});
