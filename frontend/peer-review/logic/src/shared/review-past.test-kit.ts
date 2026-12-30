import {
  REVIEW_ROUND_OCCASIONS,
  SayOwnReviewWordUcDef,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  EraseOwnWordUcDef,
  GetRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import {
  OpenSchoolUiSetDef,
  REVIEW_PAST,
  ScopeReviewsScreenDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { type OutputOf, ok } from 'dmg-core';
import {
  AppCodeLoaders,
  CodeLoader,
  CodeLoaders,
  StoryDef,
  UiModuleDef,
  UiSetDef,
} from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  NAMES,
  STREAM_1,
  STREAM_TITLE,
  SUBJECT,
  streamOf,
  userOf,
} from '../peer-review-campaigns.test-kit';
import { askedId, CLOSES_AT } from '../peer-review-rounds.test-kit';
import { ScopeReviewsScreenCode } from '../read-scope-reviews/scope-reviews.scode';
import { reviewPastLoaders } from '../review-past-codes';

// Мир «Прежнего текста» и «Дописать своё», пока их экранов нет в наборе бота:
// один круг polis, где ментор сказал о студенте. Имена и тексты вымышленные.

type Round = OutputOf<typeof GetRoundUcDef>;
type Answer = NonNullable<Round['answers']>[number];
type OwnWord = NonNullable<Round['ownWords']>[number];

export const ROUND = '00000000-0000-4000-8000-0000000e0501';
export const ASKED = askedId(1);
/** N-й день после закрытия круга. */
export const day = (n: number): number => CLOSES_AT + n * 86_400_000;

const { completed: COMPLETED } = REVIEW_ROUND_OCCASIONS;
const PLACE = { part: 'student', personId: SUBJECT, question: 'text' };

/** Прежний отзыв ментора: до какого дня и что с ним стало. */
export const past = (words: string, until: number, erased?: true) => ({
  ...{ ...PLACE, said: { words }, until },
  ...(erased && { erased }),
});

/** Круг с ответом ментора; своё слово студента — по желанию. */
export const roundOf = (
  answer: Partial<Answer> = {},
  ownWord?: Omit<OwnWord, 'personId'>,
): Round => ({
  ...{ roundId: ROUND, app: SCHOOL_APP },
  polisId: '00000000-0000-4000-8000-000000000044',
  occasion: { kind: COMPLETED.kind, label: COMPLETED.label, key: 'k' },
  refs: {
    ...{ streamId: STREAM_1, subjectId: SUBJECT, mentorId: MENTOR },
    subjectOutcome: 'completed_passed',
  },
  ...{ openedAt: CLOSES_AT - 1, expiresAt: CLOSES_AT },
  ...{ sheets: [], asked: 2, answered: 1 },
  closed: { by: 'expired', at: CLOSES_AT },
  answers: [
    {
      ...{ askedId: ASKED, personId: MENTOR, sheet: 'mentor' },
      people: {
        student: [
          { personId: SUBJECT, as: { code: 'student', label: 'студент' } },
        ],
      },
      ...{ finishedAt: CLOSES_AT - 1, answered: true },
      said: [{ ...PLACE, said: { words: 'Молодец' } }],
      ...answer,
    },
  ],
  ownWords: ownWord ? [{ personId: SUBJECT, ...ownWord }] : [],
});

/** Тот же круг, пока он открыт: ответов в нём не видно. */
export const openRoundOf = (): Round => {
  const { closed, answers, ownWords, ...rest } = roundOf();
  return rest;
};

const SCREENS = [...REVIEW_PAST.screens, ScopeReviewsScreenDef] as const;

const module = UiModuleDef.define({
  name: 'peer-review',
  label: 'Отзывы',
  description: 'Прежний текст и своё слово.',
  screens: SCREENS,
  notifications: REVIEW_PAST.notifications,
  stories: [
    StoryDef.define({
      name: 'readReviews',
      label: 'Отзывы',
      description: 'Экраны отзывов в тесте.',
      callers: ['guest', 'user'],
      goal: 'чтобы проверить код экранов до подключения',
      start: ScopeReviewsScreenDef,
      screens: SCREENS,
      outcomes: {},
    }),
  ],
});
const set = UiSetDef.define({
  name: OpenSchoolUiSetDef.name,
  label: 'UI платформы',
  description: 'Прежний текст, своё слово и потоки.',
  app: OpenSchoolUiSetDef.app,
  modules: [module, StreamsUiModuleDef],
});

/** Набор с двумя экранами; круг отдаёт `round`. */
export const pastKit = (round: () => Round): RuntimeKit => {
  const kit = new RuntimeKit(
    AppCodeLoaders.ofSet(set, [
      CodeLoaders.of(module, [
        ...reviewPastLoaders(),
        CodeLoader.screen(
          ScopeReviewsScreenDef,
          async () => new ScopeReviewsScreenCode(),
        ),
      ]),
      ForeignCodes.of(StreamsUiModuleDef),
    ]),
  );
  kit.ucs
    .answer(GetRoundUcDef, () => ok(round()))
    .answer(GetStreamUcDef, ok(streamOf(STREAM_1, STREAM_TITLE)))
    .answer(SayOwnReviewWordUcDef, ok({ changed: true }))
    .answer(
      EraseOwnWordUcDef,
      ok({ ...{ roundId: ROUND, polisId: ROUND }, about: [], authorIds: [] }),
    )
    .answer(GetUsersByIdsUcDef, ({ input }) =>
      usersFound(
        ...(input as { userIds: string[] }).userIds.flatMap((id) => {
          const name = NAMES[id];
          return name === undefined ? [] : [userOf(id, name)];
        }),
      ),
    );
  return kit;
};
