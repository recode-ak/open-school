import { describe, expect, test } from 'bun:test';
import {
  EraseStudentReportUcDef,
  ListStudentReportsUcDef,
  type StudentReportLine,
} from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StudentReportsScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  refuse,
  STUDENT_RECORD,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../streams-world.test-kit';

// Экран «📒 Мои записи в polis»: записи — ответ `listStudentReports` в его
// порядке, по пять на странице. «Стереть» — у строк, где слова ещё лежат; два
// проекта за день — две разные кнопки. Записи на поток нет — отказ.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const goalId = (n: number) => `00000000-0000-4000-8000-0000000d00${n}0`;

const line = (
  n: number,
  extra: Partial<StudentReportLine> = {},
): StudentReportLine => ({
  id: `00000000-0000-4000-8000-0000000c00${String(n).padStart(2, '0')}`,
  goalId: goalId(1),
  day: '2026-12-28',
  project: 'Основы',
  state: 'shown',
  text: `запись ${n}`,
  ...extra,
});

const kitOf = (records: StudentReportLine[], world = enrolled()) => {
  const kit = world.kit();
  kit.ucs.answer(ListStudentReportsUcDef, () => ok({ records }));
  kit.ucs.answer(EraseStudentReportUcDef, () => ok({}));
  return kit;
};
const enrolled = () =>
  new StreamsWorld()
    .withStream(streamOf(1, {}))
    .withRecord(STREAM, 'abandoned');

const open = (kit: RuntimeKit, page?: number) =>
  kit.runtime.open(
    StudentReportsScreenDef.at({
      streamId: STREAM,
      ...(page === undefined ? {} : { page }),
    }),
    RuntimeKit.options(subjectContext(VIEWER)),
  );
type Opened = Awaited<ReturnType<typeof open>>;
const dataOf = (screen: Opened) =>
  screen.view().data as DataOf<typeof StudentReportsScreenDef>;
const names = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

describe('«Мои записи в polis»', () => {
  test('спрашивает о своей записи; стирать можно то, чьи слова лежат', async () => {
    const records = [
      line(1),
      line(2, { goalId: goalId(2), project: 'Игра' }),
      line(3, { state: 'erasing' }),
      line(4, { state: 'erased', text: undefined }),
    ];
    const kit = kitOf(records);

    const screen = await open(kit);

    expect(
      kit.ucs.calls.find((it) => it.uc === 'listStudentReports')?.input,
    ).toEqual({ studentId: STUDENT_RECORD });
    expect(dataOf(screen)).toMatchObject({
      records,
      erasable: [
        { id: records[0]?.id, label: '🗑 Стереть: 28 дек., «Основы»' },
        { id: records[1]?.id, label: '🗑 Стереть: 28 дек., «Игра»' },
      ],
      page: 0,
      pages: 1,
    });
    expect(names(screen)).toStrictEqual(['erase', 'toStream']);
  });

  test('по пять на странице', async () => {
    const screen = await open(
      kitOf(Array.from({ length: 6 }, (_, n) => line(n))),
    );

    expect(dataOf(screen).records).toHaveLength(5);
    expect(names(screen)).toStrictEqual(['erase', 'next', 'toStream']);
  });

  test('листание: «След.» — шестая запись, «Пред.» — первые пять; стирается запись своей страницы', async () => {
    const records = Array.from({ length: 6 }, (_, n) =>
      line(n, { day: `2026-12-2${8 - n}` }),
    );
    const kit = kitOf(records);

    const first = await open(kit);
    expect(await first.act({ action: 'next', revision: 1, trace })).toEqual(
      movedTo('studentReports', { streamId: STREAM, page: 1 }),
    );

    const second = await open(kit, 1);
    expect(dataOf(second)).toMatchObject({ records: [records[5]], page: 1 });
    expect(names(second)).toStrictEqual(['erase', 'prev', 'toStream']);
    expect(await second.act({ action: 'prev', revision: 1, trace })).toEqual(
      movedTo('studentReports', { streamId: STREAM }),
    );

    const third = await open(kit, 1);
    const erased = await third.act({
      action: 'erase',
      input: { id: records[5]?.id },
      confirmed: true,
      revision: 1,
      trace,
    });
    expect(
      kit.ucs.calls.filter((it) => it.uc === 'eraseStudentReport'),
    ).toMatchObject([{ input: { day: '2026-12-23' } }]);
    expect(erased).toMatchObject({ kind: 'stayed' });
    expect(dataOf(third).page).toBe(1);
  });

  test('«Стереть» — запись, цель и день, список перечитан с заметкой', async () => {
    const record = line(2, { goalId: goalId(2) });
    const kit = kitOf([line(1), record]);
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'erase',
      input: { id: record.id },
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(
      kit.ucs.calls
        .filter((call) => call.uc === 'eraseStudentReport')
        .map((call) => call.input),
    ).toStrictEqual([
      { studentId: STUDENT_RECORD, goalId: goalId(2), day: '2026-12-28' },
    ]);
    expect(outcome).toMatchObject({
      kind: 'stayed',
      note: '⏳ Слова сотрутся в ближайшие десять минут. Если polis не отвечает — позже.',
    });
  });

  test('polis молчит — общий отказ; своей записи нет — polis не спрошен', async () => {
    const silent = kitOf([]);
    silent.ucs.answer(
      ListStudentReportsUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );
    const alien = kitOf([], new StreamsWorld().withStream(streamOf(1, {})));

    expect((await open(silent)).view().data).toBeUndefined();
    expect((await open(alien)).view().data).toBeUndefined();
    expect(alien.ucs.calls.map((it) => it.uc)).not.toContain(
      'listStudentReports',
    );
  });
});
