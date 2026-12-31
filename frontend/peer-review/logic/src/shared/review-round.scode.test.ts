import { describe, expect, test } from 'bun:test';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReviewRoundScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  PEER_A,
  PEER_B,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-people.test-kit';
import {
  askedId,
  CLOSES_AT,
  optionsOf,
  RoundsWorld,
  silent,
} from '../peer-review-rounds.test-kit';
import type { RoundSpec } from '../peer-review-rounds.test-kit.types';

// Окно отзывов: о ком написано, о ком ещё можно, и прежние кнопки.

const trace = requestTrace('r-act');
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
const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const worldOf = (spec: RoundSpec = {}) => {
  const world = new RoundsWorld();
  return { world, id: world.add(spec), kit: world.kit() };
};

const rowOf = (userId: string, role: 'mentor' | 'student') => {
  const name = NAMES[userId] as string;
  return { ...{ userId, role, label: name }, name };
};

describe('окно отзывов — данные', () => {
  test('ответ не закончен: пишут только о менторе, пусть черновик и есть', async () => {
    const { kit, id } = worldOf({ said: { [MENTOR]: TEXT } });

    const screen = await open(kit, id);

    expect(dataOf(screen)).toMatchObject({
      status: 'open',
      campaign: {
        ...{ title: STREAM_TITLE, myRole: 'subject', closesAt: CLOSES_AT },
        ...{ written: [], unwritten: [rowOf(MENTOR, 'mentor')] },
      },
    });
    expect(actionsOf(screen)).toEqual(['hub', 'open']);
    expect(JSON.stringify(screen.view())).not.toContain(TEXT);
  });

  test('ответ закончен: итог — о ком написал и кого пропустил', async () => {
    const { kit, id } = worldOf({ finished: true, said: { [PEER_A]: TEXT } });

    const screen = await open(kit, id);

    expect(dataOf(screen)).toMatchObject({
      status: 'finished',
      campaign: {
        written: [rowOf(PEER_A, 'student')],
        unwritten: [rowOf(MENTOR, 'mentor'), rowOf(PEER_B, 'student')],
      },
    });
    expect(actionsOf(screen)).toEqual(['hub', 'open', 'revise']);
  });

  test('всем написал и круг закрыт — остаётся только правка', async () => {
    const { kit, id } = worldOf({
      ...{ leftBy: 'self', finished: true, closed: 'all' },
      said: { [MENTOR]: TEXT },
    });

    const screen = await open(kit, id);

    expect(dataOf(screen).status).toBe('finished');
    expect(actionsOf(screen)).toEqual(['hub', 'revise']);
  });

  test('ментору — о студенте', async () => {
    const { kit, id } = worldOf({ role: 'mentor', leftBy: 'self' });

    const { campaign } = dataOf(await open(kit, id, MENTOR));

    expect(campaign).toMatchObject({
      ...{ myRole: 'mentor', subjectName: NAMES[SUBJECT], leftBy: 'self' },
      unwritten: [rowOf(SUBJECT, 'student')],
    });
  });

  test('имени нет — нейтральная подпись', async () => {
    const { world, kit, id } = worldOf({ leftBy: 'self' });
    world.names.delete(MENTOR);

    const { campaign } = dataOf(await open(kit, id));

    expect(campaign?.unwritten).toEqual([
      { userId: MENTOR, label: 'Адресат', role: 'mentor' },
    ]);
  });

  test.each([
    ['closed', { closed: 'expired' }],
    ['returned', { closed: 'app' }],
  ] as const)(
    'не ответил и опоздал — %s, без данных окна',
    async (status, spec) => {
      const { kit, id } = worldOf(spec);

      const screen = await open(kit, id);

      expect(dataOf(screen)).toEqual({ status });
      expect(actionsOf(screen)).toEqual(['hub']);
    },
  );

  test.each([
    ['open', PEER_B],
    ['revise', PEER_A],
  ])('«%s» ведёт на ввод об этом человеке', async (action, userId) => {
    const { kit, id } = worldOf({ finished: true, said: { [PEER_A]: TEXT } });
    const screen = await open(kit, id);

    expect(
      await screen.act({ action, input: { userId }, revision: 1, trace }),
    ).toEqual(movedTo('reviewInput', { campaignId: id, recipientId: userId }));
  });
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
