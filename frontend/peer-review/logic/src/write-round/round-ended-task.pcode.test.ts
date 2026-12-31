import { describe, expect, test } from 'bun:test';
import { REVIEW_ROUND_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import { MyTasksScreenDef, NOT_RECEIVED, StreamsUiModuleDef } from '@o-scl/ui';
import { type RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { peerReviewCodes } from '../peer-review-codes';
import {
  MENTOR,
  NAMES,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
} from '../peer-review-people.test-kit';
import {
  askedId,
  optionsOf,
  RoundsWorld,
  silent,
} from '../peer-review-rounds.test-kit';
import type { RoundSpec } from '../peer-review-rounds.test-kit.types';

// Карточка окна отзывов в «На мне»: дело есть, пока ответ не закончен.

const trace = requestTrace('r-act');
const { ended, left } = REVIEW_ROUND_TASK_KINDS;
const REFS = {
  askedId: askedId(1),
  roundId: '00000000-0000-4000-8000-0000000b0001',
  ...{ streamId: STREAM_1, subjectId: SUBJECT },
};

const worldOf = (
  spec: RoundSpec = {},
  refs: Readonly<Record<string, string>> = REFS,
) => {
  const world = new RoundsWorld();
  world.add(spec);
  const kind = spec.leftBy ? left : ended;
  const kit = world.kit(
    TaskCaseHost.codes({ kind, refs }, peerReviewCodes(), [StreamsUiModuleDef]),
  );
  return { world, kit };
};
const open = (kit: RuntimeKit, me = SUBJECT) =>
  kit.runtime.open(MyTasksScreenDef.at({}), optionsOf(me));
const caseOf = async (kit: RuntimeKit, me = SUBJECT) =>
  TaskCaseHost.caseOf((await open(kit, me)).view());

describe('окно отзывов в «На мне»', () => {
  test('студент закончил: кому писать и срок в его зоне', async () => {
    const { kit } = worldOf({ moduleOutcome: 'advanced' });

    expect(await caseOf(kit)).toMatchObject({
      take: {},
      data: {
        ...{ askedId: askedId(1), streamTitle: STREAM_TITLE },
        ...{ heading: 'subject_advanced', whom: 'everyone' },
        ...{ firstId: MENTOR, until: '2 января, 14:00' },
      },
    });
  });

  test('ментору — дело о студенте', async () => {
    const { kit } = worldOf({ role: 'mentor', leftBy: 'self' });

    expect(await caseOf(kit, MENTOR)).toMatchObject({
      take: { who: SUBJECT },
      data: { heading: 'mentor_self', whom: 'student', name: NAMES[SUBJECT] },
    });
  });

  test('ушёл: пишет только ментору; чем кончилось, неизвестно — без этого', async () => {
    const quit = await caseOf(worldOf({ leftBy: 'stopped' }).kit);
    const plain = await caseOf(worldOf().kit);

    expect(quit?.data).toMatchObject({
      ...{ heading: 'subject_stopped', whom: 'mentor' },
    });
    expect(plain?.data).toMatchObject({ heading: 'subject' });
  });

  test('карточка ведёт сразу на ввод: студента — о менторе, ментора — о студенте', async () => {
    const write = async ({ kit }: { kit: RuntimeKit }, me: string) =>
      (await open(kit, me)).act({
        ...{ action: 'roundEndedTask.write', input: {} },
        ...{ revision: 1, trace },
      });
    const campaignId = askedId(1);

    expect(await write(worldOf(), SUBJECT)).toEqual(
      movedTo('reviewInput', { campaignId, recipientId: MENTOR }),
    );
    expect(await write(worldOf({ role: 'mentor' }), MENTOR)).toEqual(
      movedTo('reviewInput', { campaignId, recipientId: SUBJECT }),
    );
  });

  test('отзыв записан, а ответ не закончен — дело остаётся', async () => {
    const { kit } = worldOf({ said: { [MENTOR]: 'Терпеливо разбирала' } });

    expect((await caseOf(kit))?.data).toMatchObject({ whom: 'everyone' });
  });

  test.each([
    ['ответ закончен', { finished: true }],
    ['срок вышел', { closed: 'expired' }],
    ['студент вернулся', { closed: 'app' }],
  ] as const)('%s — дела нет', async (_, spec) => {
    expect(await caseOf(worldOf(spec).kit)).toBeUndefined();
  });

  test('чужое окно и `refs` не по форме — дела нет', async () => {
    const alien = worldOf({}, { ...REFS, askedId: askedId(9) });
    const odd = worldOf({}, { streamId: STREAM_1 });

    expect(await caseOf(alien.kit)).toBeUndefined();
    expect(await caseOf(odd.kit)).toBeUndefined();
  });

  test('polis молчит — дело на месте, сведений нет, ведёт в «Мои отзывы»', async () => {
    const { kit } = worldOf();
    kit.ucs.answer(GetMyAnswerUcDef, silent);
    const screen = await open(kit);

    expect(TaskCaseHost.caseOf(screen.view())?.data).toEqual({
      ...{ askedId: askedId(1), streamTitle: STREAM_TITLE },
    });
    const outcome = await screen.act({
      ...{ action: 'roundEndedTask.write', input: {} },
      ...{ revision: 1, trace },
    });
    expect(outcome).toEqual(movedTo('reviewHub', { page: 0 }));
  });

  test('потоки молчат — вместо названия слова об этом', async () => {
    const { kit } = worldOf();
    kit.ucs.answer(GetStreamUcDef, silent);

    expect((await caseOf(kit))?.data).toMatchObject({
      ...{ streamTitle: NOT_RECEIVED, heading: 'subject' },
    });
  });
});
