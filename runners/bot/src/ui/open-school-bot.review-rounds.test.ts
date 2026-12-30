import { describe, expect, test } from 'bun:test';
import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import {
  REVIEW_ROUND_OCCASIONS,
  REVIEW_ROUND_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  type StreamWithRights,
} from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { reviewRoundLoaders } from '@o-scl/fe-peer-review';
import { reviewRoundViews } from '@o-scl/fe-peer-review-chat';
import { profileChatViews } from '@o-scl/fe-profile-chat';
import { streamsChatViews } from '@o-scl/fe-streams-chat';
import { tasksCodes } from '@o-scl/fe-tasks';
import { tasksChatViews } from '@o-scl/fe-tasks-chat';
import {
  MyTasksScreenDef,
  OpenSchoolUiSetDef,
  ProfileUiModuleDef,
  REVIEW_ROUNDS,
  ReviewRoundScreenDef,
  ReviewRoundsScreenDef,
  ReviewWordsScreenDef,
  StreamsUiModuleDef,
  TasksUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, type OutputOf, ok } from 'dmg-core';
import { AppCodeLoaders, CodeLoaders, UiModuleDef, UiSetDef } from 'dmg-ui';
import { AppChatViews, ChatViews } from 'dmg-ui/chat-ui';
import { ExamplePreview, ForeignCodes } from 'dmg-ui/testing';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { TelegramSnapshotRenderer } from '../../tests/helpers/telegram-snapshot-renderer';

// Снимки отзывов на круге polis, пока их нет в наборе бота: текст и кнопки, как
// в Telegram. С переключением случаи уходят в общие снимки превью.

const module = UiModuleDef.define({
  name: 'peer-review',
  label: 'Отзывы',
  description: 'Письмо отзывов на круге polis.',
  ...REVIEW_ROUNDS,
});
const set = UiSetDef.define({
  name: OpenSchoolUiSetDef.name,
  label: 'UI платформы',
  description: 'Отзывы на круге polis и соседи, куда они ведут.',
  app: OpenSchoolUiSetDef.app,
  modules: [module, StreamsUiModuleDef, TasksUiModuleDef, ProfileUiModuleDef],
});
const codes = () =>
  AppCodeLoaders.ofSet(set, [
    CodeLoaders.of(module, reviewRoundLoaders()),
    tasksCodes(),
    ForeignCodes.of(StreamsUiModuleDef),
    ForeignCodes.of(ProfileUiModuleDef),
  ]);
const views = () =>
  AppChatViews.ofSet(set, [
    ChatViews.of(module, reviewRoundViews),
    streamsChatViews,
    tasksChatViews,
    profileChatViews,
  ]);

const preview = (back = true) =>
  new ExamplePreview({
    ...{
      set,
      codes: codes(),
      renderer: new TelegramSnapshotRenderer(views(), { back }),
    },
    context: {
      ...{ locale: 'ru-RU', timeZone: 'Asia/Oral' },
      ...{ delegate: false, readOnly: false },
    },
  });

type Example = { readonly label: string };
type WithExamples = {
  readonly label: string;
  readonly examples: Readonly<Record<string, Example>>;
};

/** Имя случая — словами: по нему снимок читает человек. */
const casesOf = <D extends WithExamples>(defs: readonly D[]) =>
  defs.flatMap((def) =>
    Object.entries(def.examples).map(
      ([name, { label }]) => [`${def.label}: ${label}`, def, name] as const,
    ),
  );

describe('отзывы на круге polis:', () => {
  test.each(
    casesOf([
      ReviewRoundsScreenDef,
      ReviewRoundScreenDef,
      ReviewWordsScreenDef,
    ]),
  )('экран. %s', async (_, def, example) => {
    expect(await preview().screen(def, example)).toMatchSnapshot();
  });

  test('без «Назад» — кнопка «Мои отзывы»', async () => {
    expect(
      await preview(false).screen(ReviewRoundScreenDef, 'student'),
    ).toMatchSnapshot();
  });

  test.each(casesOf(REVIEW_ROUNDS.notifications))(
    'сообщение. %s',
    async (_, def, example) => {
      expect(await preview().notification(def, example)).toMatchSnapshot();
    },
  );
});

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [ASKED, ROUND, STREAM, MENTOR, STUDENT, MATE] = [1, 2, 3, 4, 5, 6].map(
  id,
) as [string, string, string, string, string, string];
const PEOPLE = {
  [MENTOR]: 'Анна Ли',
  [STUDENT]: 'Иван Соколов',
  [MATE]: 'Пётр Ким',
};
/** 2 января 2027, 14:00 в Уральске. */
const CLOSES_AT = Date.UTC(2027, 0, 2, 9);
const OPENED_AT = CLOSES_AT - 3 * 86_400_000;

/** Идущий поток мира: так его отдаёт `getStream`. */
const STREAM_VIEW: StreamWithRights = {
  uuid: STREAM,
  polisId: streamPolisOf(STREAM),
  schoolId: '00000000-0000-4000-8000-0000000a0201',
  mentorId: MENTOR,
  moduleId: '00000000-0000-4000-8000-0000000a0101',
  title: 'Fullstack JavaScript — осень',
  description: 'Поток модуля',
  startDate: OPENED_AT,
  status: 'active',
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: true,
  acceptsEntry: true,
  createdAt: OPENED_AT,
  updatedAt: OPENED_AT,
  version: 1,
};

type Card = {
  readonly me: 'mentor' | 'student';
  readonly left?: 'self' | 'stopped';
  readonly written?: true;
  readonly silent?: true;
};
type Answer = OutputOf<typeof GetMyAnswerUcDef>;

/** Ответ polis о своём окне. */
const answerOf = ({ me, left, written }: Card): Answer => {
  const parts: Record<string, string[]> =
    me === 'mentor'
      ? { student: [STUDENT] }
      : { mentor: [MENTOR], ...(!left && { classmates: [MATE] }) };
  const asked = Object.entries(parts).flatMap(([part, ids]) =>
    ids.map((personId) => ({ part, personId, question: 'text' })),
  );
  const { kind, label } = REVIEW_ROUND_OCCASIONS[left ? 'left' : 'completed'];
  return {
    askedId: ASKED,
    round: {
      ...{ roundId: ROUND, app: SCHOOL_APP, polisId: id(44) },
      occasion: { kind, label, key: 'k' },
      refs: {
        ...{ streamId: STREAM, subjectId: STUDENT, mentorId: MENTOR },
        subjectOutcome: left ? 'dropped' : 'completed_passed',
        ...(left ? { leftBy: left } : { moduleOutcome: 'advanced' }),
      },
      ...{ openedAt: OPENED_AT, expiresAt: CLOSES_AT },
    },
    sheet: {
      code: me,
      parts: Object.keys(parts).map((code) => ({
        ...{ code, about: 'people' as const },
        questions: [{ code: 'text', text: 'Отзыв', kind: 'words' as const }],
      })),
    },
    people: Object.fromEntries(
      Object.entries(parts).map(([part, ids]) => [
        part,
        ids.map((personId) => ({ personId, as: { code: part, label: part } })),
      ]),
    ),
    answer: {
      ...{ state: written ? 'started' : 'new', picked: {}, left: asked.length },
      steps: asked.map((step, i) =>
        written && i === 0
          ? { ...step, state: 'answered' as const, said: { words: 'Помогал' } }
          : { ...step, state: 'empty' as const },
      ),
    },
  };
};

const cardOf = async (card: Card): Promise<string> => {
  const kit = new RuntimeKit(codes());
  const { ended, left } = REVIEW_ROUND_TASK_KINDS;
  kit.ucs
    .answer(ListMyTasksUcDef, () =>
      ok({
        ...{ total: 1, page: 0 },
        task: {
          ...{ taskId: id(7), kind: card.left ? left : ended, key: ASKED },
          refs: {
            ...{ askedId: ASKED, roundId: ROUND },
            ...{ streamId: STREAM, subjectId: STUDENT },
          },
          openedAt: OPENED_AT,
        },
      }),
    )
    .answer(GetMyAnswerUcDef, () =>
      card.silent
        ? CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'questionnaires' })
        : ok(answerOf(card)),
    )
    .answer(GetStreamUcDef, () => ok(STREAM_VIEW))
    .answer(ListClosedChannelsUcDef, () => ok({ userIds: [] }))
    .answer(GetUsersByIdsUcDef, () =>
      ok({
        users: Object.entries(PEOPLE).map(([uuid, name], i) => ({
          ...{ uuid, name, telegramId: i + 1, createdAt: OPENED_AT },
        })),
        unavailable: [],
      }),
    );
  const uuid = card.me === 'mentor' ? MENTOR : STUDENT;
  const screen = await kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options({
      timeZone: 'Asia/Oral',
      subject: {
        uuid,
        hasRole: () => false,
        isSchoolMentor: () => uuid === MENTOR,
        isSchoolOrganizer: () => false,
        isModerator: () => false,
      },
    }),
  );
  expect(kit.faults).toEqual([]);
  expect((screen.view().data as { total: number }).total).toBe(1);
  return new TelegramSnapshotRenderer(views()).screen(screen.view());
};

describe('окно отзывов в «На мне» —', () => {
  test.each<[string, Card]>([
    ['студенту: закончил', { me: 'student' }],
    [
      'студенту: закончил, записано и не отправлено',
      { me: 'student', written: true },
    ],
    ['студенту: ушёл', { me: 'student', left: 'self' }],
    ['ментору: студент закончил', { me: 'mentor' }],
    ['ментору: студент перестал учиться', { me: 'mentor', left: 'stopped' }],
    ['ментору: записано и не отправлено', { me: 'mentor', written: true }],
    ['polis молчит', { me: 'student', silent: true }],
  ])('%s', async (_, card) => {
    expect(await cardOf(card)).toMatchSnapshot();
  });
});
