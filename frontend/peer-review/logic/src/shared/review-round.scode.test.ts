import { describe, expect, test } from 'bun:test';
import {
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReviewRoundScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  PEER_A,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-people.test-kit';
import {
  askedId,
  CLOSES_AT,
  optionsOf,
  RoundsWorld,
  silent,
  TAKEN_BACK_AT,
} from '../peer-review-rounds.test-kit';
import type { RoundSpec } from '../peer-review-rounds.test-kit.types';

// Окно отзывов: состояния по своему ответу в polis, «Готово» и прежние кнопки.

const trace = requestTrace('r-act');
const MENTOR_NAME = NAMES[MENTOR] as string;
const TEXT = 'Терпеливо разбирала мои ошибки';

const open = (kit: RuntimeKit, id: string, me = SUBJECT) =>
  kit.runtime.open(ReviewRoundScreenDef.at({ campaignId: id }), optionsOf(me));
type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => {
  expect(screen.view().status).toBe('ready');
  return screen.view().data as DataOf<typeof ReviewRoundScreenDef>;
};
const actionsOf = (screen: Opened) =>
  screen
    .view()
    .actions.map(({ name }) => name)
    .sort();
const finish = (screen: Opened) =>
  screen.act({ action: 'finish', input: {}, revision: 1, trace });
const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const worldOf = (spec: RoundSpec = {}) => {
  const world = new RoundsWorld();
  return { world, id: world.add(spec), kit: world.kit() };
};

describe('окно отзывов — данные', () => {
  test('ничего не написано: адресаты есть, «Готово» нет', async () => {
    const { kit, id } = worldOf();

    const screen = await open(kit, id);

    expect(dataOf(screen)).toMatchObject({
      status: 'open',
      campaign: {
        ...{ title: STREAM_TITLE, myRole: 'subject', closesAt: CLOSES_AT },
        ...{ done: 0, total: 3 },
      },
    });
    expect(dataOf(screen).campaign?.recipients[0]).toEqual({
      ...{ userId: MENTOR, label: MENTOR_NAME, name: MENTOR_NAME },
      ...{ role: 'mentor', hasMyReview: false },
    });
    expect(actionsOf(screen)).toEqual(['hub', 'open']);
  });

  test('записан хоть один — можно «Готово»; сам текст в окно не попадает', async () => {
    const { kit, id } = worldOf({ said: { [PEER_A]: TEXT } });

    const screen = await open(kit, id);

    expect(dataOf(screen).campaign?.done).toBe(1);
    expect(actionsOf(screen)).toEqual(['finish', 'hub', 'open']);
    expect(JSON.stringify(screen.view())).not.toContain(TEXT);
  });

  test('ментору названо, о чьей учёбе окно', async () => {
    const { kit, id } = worldOf({ role: 'mentor', leftBy: 'self' });

    const { campaign } = dataOf(await open(kit, id, MENTOR));

    expect(campaign).toMatchObject({
      ...{ myRole: 'mentor', subjectName: NAMES[SUBJECT], leftBy: 'self' },
      total: 1,
    });
  });

  test('имени нет — нейтральная подпись', async () => {
    const { world, kit, id } = worldOf({ leftBy: 'self' });
    world.names.delete(MENTOR);

    const { campaign } = dataOf(await open(kit, id));

    expect(campaign?.recipients).toEqual([
      { userId: MENTOR, label: 'Адресат', role: 'mentor', hasMyReview: false },
    ]);
  });

  test.each([
    ['closed', { closed: 'expired' }],
    ['returned', { closed: 'app' }],
  ] as const)(
    'не отправил и опоздал — %s, без данных окна',
    async (status, spec) => {
      const { kit, id } = worldOf(spec);

      const screen = await open(kit, id);

      expect(dataOf(screen)).toEqual({ status });
      expect(actionsOf(screen)).toEqual(['hub']);
    },
  );
});

describe('окно отзывов — прежняя кнопка и чужое окно', () => {
  test.each([
    ['такой строки нет', askedId(9), {}],
    ['круг не про отзывы', askedId(1), { occasion: { kind: 'course-wish' } }],
  ])(
    '%s — `missing`, дверь в «Мои отзывы» остаётся',
    async (_, id, foreign) => {
      const { kit } = worldOf({ foreign });

      const screen = await open(kit, id);

      expect(dataOf(screen)).toEqual({ status: 'missing' });
      expect(await screen.act({ action: 'hub', revision: 1, trace })).toEqual(
        movedTo('reviewHub', { page: 0 }),
      );
      expect(callsOf(kit, 'getStream')).toEqual([]);
    },
  );

  test('polis молчит — отказ экрана, а не «окна нет»', async () => {
    const { kit, id } = worldOf();
    kit.ucs.answer(GetMyAnswerUcDef, silent);

    expect((await open(kit, id)).view().status).toBe('refused');
  });
});

describe('«Готово»', () => {
  test('отправляет и показывает то же окно отправленным', async () => {
    const { kit, id } = worldOf({ said: { [MENTOR]: TEXT } });

    const screen = await open(kit, id);

    const outcome = await finish(screen);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'finishAnswer').map(({ input }) => input)).toEqual([
      { askedId: id },
    ]);
    expect(dataOf(screen).status).toBe('sent');
    expect(actionsOf(screen)).toEqual([
      ...['hub', 'revise', 'rewrite', 'takeBack'],
    ]);
  });

  test('ответили оба — отзывы открыты', async () => {
    const { kit, id } = worldOf({ finished: true, closed: 'all' });

    expect(dataOf(await open(kit, id)).status).toBe('opened');
  });

  test('окно закрылось под рукой — перечитано без заметки', async () => {
    const { world, kit, id } = worldOf({ said: { [MENTOR]: TEXT } });
    const screen = await open(kit, id);
    world.close(id, 'expired');

    expect(await finish(screen)).toEqual({ kind: 'stayed', revision: 2 });
    expect(dataOf(screen).status).toBe('closed');
  });

  test('polis молчит — заметка, окно то же', async () => {
    const { kit, id } = worldOf({ said: { [MENTOR]: TEXT } });
    const screen = await open(kit, id);
    kit.ucs.answer(FinishAnswerUcDef, silent);

    expect(await finish(screen)).toMatchObject({
      kind: 'stayed',
      note: ReviewRoundScreenDef.notes.notFinished.label,
    });
  });
});

describe('после «Готово»', () => {
  const act = (screen: Opened, action: string, userId: string) =>
    screen.act({ action, input: { userId }, revision: 1, trace });

  test('кого исправить и снять, кому написать — разными списками', async () => {
    const { kit, id } = worldOf({ finished: true, said: { [MENTOR]: TEXT } });

    const { campaign } = dataOf(await open(kit, id));

    expect(campaign?.sent?.written).toEqual([
      { userId: MENTOR, label: MENTOR_NAME },
    ]);
    expect(campaign?.sent?.unwritten).toHaveLength(2);
  });

  test('до «Готово» этих ходов нет', async () => {
    const { kit, id } = worldOf({ said: { [MENTOR]: TEXT } });

    expect(dataOf(await open(kit, id)).campaign).not.toHaveProperty('sent');
  });

  test('снятый — с днём и среди тех, кому пишут заново', async () => {
    const { kit, id } = worldOf({
      ...{ finished: true, closed: 'all', takenBack: { [MENTOR]: TEXT } },
    });

    const screen = await open(kit, id);
    const { campaign } = dataOf(screen);

    expect(campaign?.recipients[0]).toMatchObject({
      ...{ userId: MENTOR, hasMyReview: false, takenBackAt: TAKEN_BACK_AT },
    });
    expect(campaign?.sent?.written).toEqual([]);
    expect(actionsOf(screen)).toEqual(['hub', 'rewrite']);
    expect(JSON.stringify(screen.view())).not.toContain(TEXT);
  });

  test.each([
    ['revise', 'reviewRevision', MENTOR],
    ['takeBack', 'reviewTakeBack', MENTOR],
    ['rewrite', 'reviewRevision', PEER_A],
  ])('%s ведёт в %s о том же человеке', async (action, to, userId) => {
    const { kit, id } = worldOf({ finished: true, said: { [MENTOR]: TEXT } });

    expect(await act(await open(kit, id), action, userId)).toEqual(
      movedTo(to, { campaignId: id, recipientId: userId }),
    );
  });
});
