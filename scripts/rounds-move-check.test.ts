import { afterEach, describe, expect, it, setDefaultTimeout } from 'bun:test';
import { RoundsMovedMark } from '@o-scl/assembly';
import {
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ReviseAnswerUcDef,
  SaveAnswerUcDef,
  SayOwnWordUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type OutputOf, UserCaller } from 'dmg-core';
import { expectOk, useTempDir } from 'dmg-core/testing';
import { RoundsMoveRun } from './rounds-move';
import {
  LIVE_POLIS_TIMEOUT_MS,
  LivePolis,
} from './rounds-move/live-polis.test-kit';
import example from './rounds-move/rounds.example.json';
import {
  EXPORTED_AT,
  putRecords,
  SCHOOL_POLIS,
  sample,
} from './rounds-move/rounds-move.test-kit';
import type {
  CallPolis,
  MovedFile,
  MovedRound,
} from './rounds-move/rounds-move.types';
import { memoryIo } from './script-io.test-kit';

// Сверка с настоящим polis: круги в него пишет его же `from-school.ts`.

setDefaultTimeout(LIVE_POLIS_TIMEOUT_MS);

const dir = useTempDir('rounds-move-check-');
const { rounds } = example as unknown as MovedFile;
const places = RoundsMoveRun.placesOf(SCHOOL_POLIS);
const MOVED_AT = EXPORTED_AT + 1;

type Seen = OutputOf<typeof GetRoundUcDef>;
type Mine = OutputOf<typeof GetMyAnswerUcDef>;
type Tamper = {
  readonly round?: (seen: Seen) => object;
  readonly mine?: (seen: Mine) => object;
};

let polis: LivePolis | undefined;
afterEach(async () => {
  await polis?.stop();
  polis = undefined;
});

const file = () => dir().file('rounds.json');

/** Шаг скрипта; `tamper` — подмена того, что ответил polis. */
const run = async (
  mode: string,
  { tamper = {}, answers = [] }: { tamper?: Tamper; answers?: string[] } = {},
) => {
  const { io, out, err, asked } = memoryIo(answers);
  const terminal = RoundsMoveRun.terminalPorts();
  const call = (url: string): CallPolis => {
    const real = terminal.polis(url);
    return async (uc, input, caller) => {
      const res = await real(uc, input, caller);
      const change =
        uc === (GetRoundUcDef as unknown)
          ? tamper.round
          : uc === (GetMyAnswerUcDef as unknown)
            ? tamper.mine
            : undefined;
      if (!res.ok || !change) return res;
      const value = { ...(res.value as object), ...change(res.value as never) };
      return { ...res, value } as typeof res;
    };
  };
  const ports = { io, places, now: () => MOVED_AT, polis: call };
  const args =
    mode === 'export'
      ? [mode, file()]
      : [mode, file(), '--polis', polis?.url ?? ''];
  const code = await RoundsMoveRun.run(args, dir().path, ports);
  return { code, out: out.join('\n'), err: err.join('\n'), asked };
};

/** Прежние записи выгружены и перенесены. */
const moved = async () => {
  await putRecords(dir().path, sample());
  expect((await run('export')).code).toBe(0);
  const polisIds = [...new Set(rounds.map(({ polisId }) => polisId))];
  polis = await LivePolis.start(dir().file('polis'), polisIds);
  await polis.move(file());
};

/** Круг образца: по нему и говорит сверка. */
const roundOf = (when: (round: MovedRound) => boolean): MovedRound => {
  const found = rounds.find(when);
  if (!found) throw new Error('в образце такого круга нет');
  return found;
};
const window = roundOf(
  ({ closed, refs }) => !!refs?.streamId && closed?.by === 'all',
);
const done = roundOf(
  ({ closed, refs }) => !refs?.streamId && closed?.by === 'all',
);
const open = roundOf(({ closed }) => !closed);
const aborted = roundOf(
  ({ closed, answers }) => closed?.by === 'app' && answers.length > 0,
);
const words = 'секретное слово';
const only =
  (round: MovedRound, change: (seen: Seen) => object) =>
  (seen: Seen): object =>
    seen.roundId === round.roundId ? change(seen) : {};
const rows =
  (change: (row: NonNullable<Seen['answers']>[number]) => object) =>
  ({ answers = [] }: Seen): object => ({
    answers: answers.map((row) => ({ ...row, ...change(row) })),
  });

describe('rounds-move check', () => {
  it('перенос сошёлся: числа по polis, отметки ещё нет', async () => {
    await moved();
    const { code, out, err } = await run('check');

    expect({ code, err }).toEqual({ code: 0, err: '' });
    expect(out.split('\n')).toEqual([
      'В polis перенесённых кругов: 10',
      'Отзывов: 6, анкет: 6, ответов в анкетах: 31',
      'Персональных: 6',
      'Ждущих желаний с кончившейся анкетой: законченных — 0, прерванных — 0',
      'Расхождений: 0',
    ]);
    expect(await new RoundsMovedMark(dir().path).read()).toBeUndefined();
  });

  it.each<[string, MovedRound, (seen: Seen) => object, string]>([
    ['полис', window, () => ({ polisId: SCHOOL_POLIS }), 'полис'],
    [
      'повод',
      window,
      ({ occasion }) => ({ occasion: { ...occasion, label: words } }),
      'повод',
    ],
    [
      'refs',
      window,
      ({ refs }) => ({ refs: { ...refs, moduleOutcome: 'advanced!' } }),
      'refs',
    ],
    [
      'открытие',
      open,
      ({ openedAt }) => ({ openedAt: openedAt + 1 }),
      'день открытия',
    ],
    [
      'анкета без метки',
      done,
      () => ({ personal: undefined }),
      'персональность',
    ],
    ['отзыв с меткой', window, () => ({ personal: true }), 'персональность'],
    ['срок', window, () => ({ expiresAt: undefined }), 'срок'],
    ['листы', done, () => ({ sheets: [] }), 'листы'],
    [
      'чем кончился',
      aborted,
      ({ closed }) => ({ closed: { ...closed, reason: words } }),
      'конец',
    ],
    ['ещё открыт', done, () => ({ closed: undefined }), 'конец'],
    [
      'лишний спрошенный',
      open,
      ({ asked }) => ({ asked: asked + 1 }),
      'спрошенные',
    ],
    [
      'спрошен другой',
      window,
      rows(() => ({ personId: SCHOOL_POLIS })),
      'спрошенные',
    ],
    ['спрошенного нет', window, () => ({ answers: [] }), 'спрошенные'],
    ['о ком', window, rows(() => ({ people: {} })), 'спрошенные'],
    [
      '«Готово»',
      done,
      rows(({ finishedAt = 0 }) => ({ finishedAt: finishedAt + 1 })),
      '«Готово»',
    ],
    [
      'чужое слово',
      done,
      rows(({ said }) => ({
        said: said.map((each) => ({ ...each, said: { words } })),
      })),
      'слова',
    ],
    [
      'слова не по порядку',
      done,
      rows(({ said }) => ({ said: said.toReversed() })),
      'слова',
    ],
    [
      'день слова на миллисекунду',
      done,
      rows(({ said, finishedAt = 0 }) => ({
        said: said.map((each) => ({
          ...each,
          at: (each.at ?? finishedAt) + 1,
        })),
      })),
      'дни слов',
    ],
    [
      'не перенесён',
      done,
      () => ({ imported: undefined }),
      'id занят новым кругом',
    ],
  ])(
    '%s — расхождение по имени круга, слов нет',
    async (_, round, change, what) => {
      await moved();
      const { code, err } = await run('check', {
        tamper: { round: only(round, change) },
      });

      expect(code).toBe(1);
      expect(err.split('\n')).toEqual([
        'polis не совпал с файлом (1):',
        expect.stringMatching(new RegExp(`^ {2}${round.roundId} — .*${what}`)),
      ]);
      expect(err).not.toContain(words);
    },
  );

  it.each([
    ['идущей', open],
    ['прерванной', aborted],
  ])('черновик %s сверяется: слова и день последнего', async (_, round) => {
    await moved();
    const mineOf = (change: (mine: Mine) => object) => (mine: Mine) =>
      mine.round.roundId === round.roundId ? change(mine) : {};
    const less = await run('check', {
      tamper: {
        mine: mineOf(({ answer }) => ({
          answer: { ...answer, steps: answer.steps.slice(1) },
        })),
      },
    });
    expect(less.err).toContain(`${round.roundId} — слова`);
    const later = await run('check', {
      tamper: {
        mine: mineOf(({ answer }) => ({
          answer: { ...answer, lastSavedAt: 1 },
        })),
      },
    });
    expect(later.err).toContain(`${round.roundId} — дни слов`);
  });

  it('тронули после переноса: правка, своё слово, ход черновика', async () => {
    await moved();
    const call = RoundsMoveRun.terminalPorts().polis(polis?.url ?? '');
    const by = (uuid = '') => new UserCaller({ type: 'user', uuid } as never);
    const [asked] = done.asked;
    const askedId = asked?.askedId ?? '';
    const place = { part: 'answers', question: 'goal_text' };
    const said = { words };
    expectOk(
      await call(
        ReviseAnswerUcDef,
        { askedId, ...place, said },
        by(asked?.personId),
      ),
    );
    const { roundId, refs } = window;
    expectOk(
      await call(
        SayOwnWordUcDef,
        { roundId, text: words },
        by(refs?.subjectId),
      ),
    );
    const [draft] = open.asked;
    const mine = { askedId: draft?.askedId ?? '', part: 'answers' };
    const more = { question: 'base_time', said: { options: ['18_20'] } };
    expectOk(
      await call(SaveAnswerUcDef, { ...mine, ...more }, by(draft?.personId)),
    );

    const { code, err } = await run('check');
    expect(code).toBe(1);
    expect(err).toContain(`${done.roundId} — слова, дни слов, ответ тронут`);
    expect(err).toContain(`${roundId} — есть своё слово`);
    expect(err).toContain(`${open.roundId} — слова, дни слов`);
    expect(err).not.toContain(words);
  });

  it('круга в polis нет, а лишний перенесённый есть — оба названы', async () => {
    await moved();
    const { questionnaires, ...rest } = sample();
    await putRecords(dir().path, {
      ...rest,
      questionnaires: questionnaires.slice(1),
    });
    await Bun.file(file()).delete();
    await run('export');
    const extra = await run('check');
    expect(extra.err).toContain('— перенесён, а в файле его нет');

    await polis?.undo();
    const none = await run('check');
    expect(none.code).toBe(1);
    expect(none.err).toContain('polis не совпал с файлом (9):');
    expect(none.err).toContain('— в polis его нет');
  });

  it('прежние записи изменились или файл правили — отказ до polis', async () => {
    await moved();
    const { reviews, ...rest } = sample();
    await putRecords(dir().path, { ...rest, reviews: reviews.slice(1) });
    const { code, err } = await run('check');

    expect(code).toBe(1);
    expect(err).toContain('файл не равен прежним записям');
  });

  it('polis молчит — отказ, а не «сошлось»', async () => {
    await moved();
    const url = polis?.url;
    await polis?.stop();
    const { code, err } = await run('check');

    expect(url).toBeDefined();
    expect(code).toBe(1);
    expect(err).toContain('SERVICE_UNAVAILABLE');
  });
});

describe('rounds-move mark', () => {
  const mark = () => new RoundsMovedMark(dir().path);

  it('сошлось и «да» — отметка с мигом и числами; повтор её не меняет', async () => {
    await moved();
    const { code, asked } = await run('mark', { answers: ['да'] });

    expect(code).toBe(0);
    expect(asked).toHaveLength(1);
    const placed = {
      ...{ at: MOVED_AT, polisUrl: polis?.url },
      numbers: { rounds: 10, reviews: 6, questionnaires: 6, answers: 31 },
    };
    expect(await mark().read()).toEqual(placed as never);

    const again = await run('mark');
    expect(again).toMatchObject({ code: 0, asked: [] });
    expect(again.out).toContain('уже стоит');
    expect(await mark().read()).toEqual(placed as never);
  });

  it('«нет», молчание, расхождение — отметки нет', async () => {
    await moved();
    expect((await run('mark', { answers: ['нет'] })).code).toBe(1);
    expect((await run('mark')).code).toBe(1);
    await polis?.undo();
    const differs = await run('mark', { answers: ['да'] });
    expect(differs).toMatchObject({ code: 1, asked: [] });
    expect(await mark().read()).toBeUndefined();
  });
});
