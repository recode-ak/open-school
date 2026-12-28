import { describe, expect, test } from 'bun:test';
import {
  EraseStreamRecordUcDef,
  ListStreamRecordsUcDef,
  type ReportLine,
} from '@o-scl/domain/stream/contract';
import { StreamRecordsScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  refuse,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Экран «📒 Записи в polis»: записи — ответ `listStreamRecords` в его порядке,
// по пять на странице, длинные слова обрезаны. «Стереть» — только у строк, где
// это разрешил домен; после нажатия список перечитан с заметкой. polis молчит —
// признак `unknown`. Тексты вида — `stream-records.view.test.ts`.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const TITLE = streamOf(1, {}).title;

const line = (n: number, extra: Partial<ReportLine> = {}): ReportLine => ({
  id: `00000000-0000-4000-8000-0000000c00${String(n).padStart(2, '0')}`,
  day: `2026-12-${String(28 - n).padStart(2, '0')}`,
  kind: 'report',
  state: 'shown',
  text: `запись ${n}`,
  canErase: false,
  ...extra,
});

const kitOf = (records: ReportLine[]) => {
  const kit = new StreamsWorld().withStream(streamOf(1, {})).kit();
  kit.ucs.answer(ListStreamRecordsUcDef, () => ok({ title: TITLE, records }));
  kit.ucs.answer(EraseStreamRecordUcDef, () => ok({}));
  return kit;
};

const open = (kit: RuntimeKit, page?: number) =>
  kit.runtime.open(
    StreamRecordsScreenDef.at({
      streamId: STREAM,
      ...(page === undefined ? {} : { page }),
    }),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) =>
  screen.view().data as DataOf<typeof StreamRecordsScreenDef>;

const names = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

describe('«Записи в polis»', () => {
  test('записи по порядку, кнопка «Стереть» — только где можно', async () => {
    const records = [line(0, { canErase: true }), line(1)];

    const screen = await open(kitOf(records));

    expect(dataOf(screen)).toStrictEqual({
      streamTitle: TITLE,
      records,
      erasable: [{ day: '2026-12-28', label: '🗑 Стереть: 28 дек.' }],
      page: 0,
      pages: 1,
    });
    expect(names(screen)).toStrictEqual(['erase', 'toStream']);
  });

  test('по пять на странице, номер за концом — последняя', async () => {
    const records = Array.from({ length: 12 }, (_, n) => line(n));
    const kit = kitOf(records);

    const first = await open(kit);
    const last = await open(kit, 9);

    expect(dataOf(first).records).toHaveLength(5);
    expect(names(first)).toStrictEqual(['next', 'toStream']);
    expect(dataOf(last)).toMatchObject({ page: 2, pages: 3 });
    expect(names(last)).toStrictEqual(['prev', 'toStream']);
  });

  test('длинные слова обрезаны', async () => {
    const screen = await open(kitOf([line(0, { text: 'а'.repeat(2000) })]));

    expect(dataOf(screen).records[0]?.text).toBe(`${'а'.repeat(299)}…`);
  });

  test('«Стереть» — поток и день, список перечитан с заметкой', async () => {
    const kit = kitOf([line(0, { canErase: true })]);
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'erase',
      input: { day: '2026-12-28' },
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(
      kit.ucs.calls
        .filter((call) => call.uc === 'eraseStreamRecord')
        .map((call) => call.input),
    ).toStrictEqual([{ streamId: STREAM, day: '2026-12-28' }]);
    expect(outcome).toMatchObject({
      kind: 'stayed',
      note: '⏳ Сотру в течение десяти минут.',
    });
  });

  test('polis молчит — признак вместо записей', async () => {
    const kit = kitOf([]);
    kit.ucs.answer(
      ListStreamRecordsUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const screen = await open(kit);

    expect(dataOf(screen)).toStrictEqual({
      streamTitle: TITLE,
      records: [],
      erasable: [],
      page: 0,
      pages: 1,
      unknown: true,
    });
  });
});
