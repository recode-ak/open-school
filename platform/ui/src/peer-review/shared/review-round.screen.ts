import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewRoundsScreenDef } from '../write-round-reviews/review-rounds.screen';
import { ReviewRecipientRole } from './review-data';
import {
  CAMPAIGN_A,
  MENTOR,
  PEER_A,
  PEER_B,
  STREAM_TITLE,
  STUDENT,
} from './review-examples';
import {
  EXAMPLE_CLOSES_AT,
  ReviewRoundFields,
  ReviewRoundStatus,
} from './review-round-data';
import { ReviewWordsScreenDef } from './review-words.screen';

/** О ком спрашивают: имя и роль — для подписи кнопки. */
const row = v.object({
  userId: F.uuid('адресата'),
  label: v.pipe(v.string(), v.description('Нейтральная подпись строки')),
  name: v.optional(
    v.pipe(v.string(), v.description('Имя адресата; нет — не найдено')),
  ),
  role: ReviewRecipientRole,
});
const rows = (what: string) => v.pipe(v.array(row), v.description(what));

const params = { campaignId: CAMPAIGN_A };

const ANNA = {
  ...{ userId: MENTOR, role: 'mentor' },
  ...{ label: 'Анна Ли', name: 'Анна Ли' },
} as const;
const PETR = {
  ...{ userId: PEER_A, role: 'student' },
  ...{ label: 'Пётр Ким', name: 'Пётр Ким' },
} as const;
const MARIA = {
  ...{ userId: PEER_B, role: 'student' },
  ...{ label: 'Мария Орлова', name: 'Мария Орлова' },
} as const;
const IVAN = {
  ...{ userId: STUDENT, role: 'student' },
  ...{ label: 'Иван Соколов', name: 'Иван Соколов' },
} as const;

/** Студент закончил учёбу и ещё не писал: сначала — о менторе. */
const STUDENT_ROUND = {
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  subjectOutcome: 'completed_passed',
  closesAt: EXAMPLE_CLOSES_AT,
  ...{ written: [], unwritten: [ANNA] },
} as const;

/** Студент ушёл: ментор — единственный. */
const LEFT_ROUND = {
  ...STUDENT_ROUND,
  subjectOutcome: 'dropped',
  leftBy: 'self',
} as const;

/** Ментор пишет о студенте. */
const MENTOR_ROUND = {
  ...STUDENT_ROUND,
  myRole: 'mentor',
  subjectName: 'Иван Соколов',
  unwritten: [IVAN],
} as const;

/**
 * Окно отзывов: о ком написано и о ком ещё можно. Пока ответ не закончен, пишут
 * о первом — менторе или студенте; дальше — короткий итог. Имя и ключ адреса
 * прежние — по ним находят экран кнопки старых сообщений; в ключе — строка
 * спрошенного из polis.
 */
export const ReviewRoundScreenDef = ScreenDef.define({
  name: 'reviewCampaign',
  label: 'Окно отзывов',
  description:
    'О ком человек уже написал и о ком ещё может: написанное редактируют, пропущенное дописывают в любой день.',
  hint: 'Напиши отзыв или отредактируй написанный',
  params: v.strictObject({
    campaignId: F.uuid('строки спрошенного — чей это ответ в круге отзывов'),
  }),
  reads: [GetMyAnswerUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: ReviewRoundStatus,
    campaign: v.optional(
      v.pipe(
        v.object({
          ...ReviewRoundFields,
          written: rows('О ком отзыв есть'),
          unwritten: rows(
            'О ком отзыва нет; ответ не закончен — только первый: ментор или студент',
          ),
        }),
        v.description('Окно; срок вышел без ответа или окна нет — поля нет'),
      ),
    ),
  }),
  actions: {
    open: {
      label: '✍️ Написать',
      description: 'Ввод отзыва человеку, о котором ещё не написано.',
      hint: 'Написать отзыв об этом человеке',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.unwritten', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewWordsScreenDef],
    },
    revise: {
      label: '✏️ Редактировать',
      description: 'Ввод нового текста вместо записанного.',
      hint: 'Отредактировать или дополнить отзыв',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.written', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewWordsScreenDef],
    },
    hub: {
      label: '↩️ Мои отзывы',
      description: 'Все окна человека с первой страницы.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
  },
  catches: [CoreErrors.SERVICE_UNAVAILABLE, CoreErrors.SERVER_INTERNAL],
  examples: {
    student: {
      label: 'До первого отзыва',
      description: 'Студент закончил учёбу: сначала пишут о менторе.',
      params,
      data: { status: 'open', campaign: STUDENT_ROUND },
    },
    finished: {
      label: 'Написал не всем',
      description: 'О менторе и соученике написано, одного пропустил.',
      params,
      data: {
        status: 'finished',
        campaign: {
          ...STUDENT_ROUND,
          ...{ written: [ANNA, PETR], unwritten: [MARIA] },
        },
      },
    },
    skipped: {
      label: 'Всех пропустил',
      description: 'Не написано ни о ком: написать можно и потом.',
      params,
      data: {
        status: 'finished',
        campaign: { ...STUDENT_ROUND, unwritten: [ANNA, PETR, MARIA] },
      },
    },
    left: {
      label: 'Студент ушёл',
      description: 'Единственный адресат — ментор.',
      params,
      data: { status: 'open', campaign: LEFT_ROUND },
    },
    leftStopped: {
      label: 'Перестал учиться',
      description: 'Уход записала платформа, учёба так и не началась.',
      params,
      data: {
        status: 'open',
        campaign: {
          ...LEFT_ROUND,
          subjectOutcome: 'never_started',
          leftBy: 'stopped',
        },
      },
    },
    mentor: {
      label: 'Ментор, до отзыва',
      description: 'Ментор пишет о студенте, который закончил учёбу.',
      params,
      data: { status: 'open', campaign: MENTOR_ROUND },
    },
    mentorFinished: {
      label: 'Ментор написал',
      description: 'Отзыв о студенте записан.',
      params,
      data: {
        status: 'finished',
        campaign: { ...MENTOR_ROUND, written: [IVAN], unwritten: [] },
      },
    },
    unnamed: {
      label: 'Адресат без имени',
      description: 'Профиль не найден: в строке только роль.',
      params,
      data: {
        status: 'open',
        campaign: {
          ...LEFT_ROUND,
          unwritten: [{ userId: MENTOR, label: 'Адресат', role: 'mentor' }],
        },
      },
    },
    closed: {
      label: 'Закрылось по сроку',
      description: 'Срок вышел без ответа.',
      params,
      data: { status: 'closed' },
    },
    returned: {
      label: 'Закрыто возвратом',
      description: 'Студент вернулся к учёбе, и школа закрыла окно об уходе.',
      params,
      data: { status: 'returned' },
    },
    missing: {
      label: 'Старая кнопка',
      description: 'Кнопка вела в прежнее окно; у чужого окна вид тот же.',
      params,
      data: { status: 'missing' },
    },
  },
});
