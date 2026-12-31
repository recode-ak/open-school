import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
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
import { ReviewRevisionScreenDef } from './review-revision.screen';
import {
  EXAMPLE_CLOSES_AT,
  ReviewRoundFields,
  ReviewRoundProgress,
  ReviewRoundStatus,
} from './review-round-data';
import { ReviewTakeBackScreenDef } from './review-take-back.screen';
import { ReviewWordsScreenDef } from './review-words.screen';

const recipient = v.object({
  userId: F.uuid('адресата'),
  label: v.pipe(v.string(), v.description('Нейтральная подпись строки')),
  name: v.optional(
    v.pipe(v.string(), v.description('Имя адресата; нет — не найдено')),
  ),
  role: ReviewRecipientRole,
  hasMyReview: v.pipe(v.boolean(), v.description('Мой отзыв адресату записан')),
  takenBackAt: v.optional(
    F.timestamp('когда я снял отзыв; нет — не снимал или окно ещё открыто'),
  ),
});

/** Строка с ходами после «Готово». */
const sentRow = v.object({
  userId: F.uuid('адресата'),
  label: v.pipe(v.string(), v.description('Нейтральная подпись строки')),
});
const sentRows = (what: string) =>
  v.pipe(v.array(sentRow), v.description(what));

const params = { campaignId: CAMPAIGN_A };

/** Студент закончил учёбу и ещё никому не написал. */
const STUDENT_ROUND = {
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  subjectOutcome: 'completed_passed',
  closesAt: EXAMPLE_CLOSES_AT,
  ...{ done: 0, total: 3 },
  recipients: [
    {
      userId: MENTOR,
      label: 'Анна Ли',
      name: 'Анна Ли',
      role: 'mentor',
      hasMyReview: false,
    },
    {
      userId: PEER_A,
      label: 'Пётр Ким',
      name: 'Пётр Ким',
      role: 'student',
      hasMyReview: false,
    },
    {
      userId: PEER_B,
      label: 'Мария Орлова',
      name: 'Мария Орлова',
      role: 'student',
      hasMyReview: false,
    },
  ],
} as const;

/** Он же записал отзыв ментору. */
const WRITTEN_ROUND = {
  ...STUDENT_ROUND,
  done: 1,
  recipients: STUDENT_ROUND.recipients.map((one) => ({
    ...one,
    hasMyReview: one.role === 'mentor',
  })),
};

const rowOf = ({ userId, label }: { userId: string; label: string }) => ({
  ...{ userId, label },
});
/** Он же после «Готово»: ментору написал, соученикам — нет. */
const SENT_ROUND = {
  ...WRITTEN_ROUND,
  sent: {
    written: STUDENT_ROUND.recipients.slice(0, 1).map(rowOf),
    unwritten: STUDENT_ROUND.recipients.slice(1).map(rowOf),
  },
};

/** Окно закрылось, и отзыв ментору он снял. */
const TAKEN_BACK_ROUND = {
  ...STUDENT_ROUND,
  recipients: STUDENT_ROUND.recipients.map((one) => ({
    ...one,
    ...(one.role === 'mentor' && { takenBackAt: Date.UTC(2027, 0, 5, 7) }),
  })),
  sent: { written: [], unwritten: STUDENT_ROUND.recipients.map(rowOf) },
};

/** Студент ушёл: пишет только ментору. */
const LEFT_ROUND = {
  ...STUDENT_ROUND,
  subjectOutcome: 'dropped',
  leftBy: 'self',
  total: 1,
  recipients: STUDENT_ROUND.recipients.slice(0, 1),
} as const;

/** Ментор пишет о студенте. */
const MENTOR_ROUND = {
  ...STUDENT_ROUND,
  myRole: 'mentor',
  subjectName: 'Иван Соколов',
  total: 1,
  recipients: [
    {
      userId: STUDENT,
      label: 'Иван Соколов',
      name: 'Иван Соколов',
      role: 'student',
      hasMyReview: false,
    },
  ],
} as const;

const MENTOR_WRITTEN = {
  ...MENTOR_ROUND,
  done: 1,
  recipients: MENTOR_ROUND.recipients.map((one) => ({
    ...one,
    hasMyReview: true,
  })),
};

const MENTOR_SENT = {
  ...MENTOR_WRITTEN,
  sent: { written: MENTOR_ROUND.recipients.map(rowOf), unwritten: [] },
};

/**
 * Окно отзывов: кому написать, что записано и «Готово». Слова уходят людям
 * только с «Готово»; исправить и снять отзыв можно и после него, но прежний текст
 * останется виден. Имя и ключ адреса прежние — по ним находят экран кнопки
 * старых сообщений; в ключе — строка спрошенного из polis.
 */
export const ReviewRoundScreenDef = ScreenDef.define({
  name: 'reviewCampaign',
  label: 'Окно отзывов',
  description:
    'Кому человек может написать, что уже записал и отправил ли: до «Готово» отзывы не видит никто. Отправленный отзыв отсюда исправляют и снимают.',
  hint: 'Напиши, кому хочешь, и нажми «Готово»',
  params: v.strictObject({
    campaignId: F.uuid('строки спрошенного — чей это ответ в круге отзывов'),
  }),
  reads: [GetMyAnswerUcDef, GetRoundUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: ReviewRoundStatus,
    campaign: v.optional(
      v.pipe(
        v.object({
          ...ReviewRoundFields,
          ...ReviewRoundProgress,
          recipients: v.pipe(
            v.array(recipient),
            v.description('О ком спрашивают, по порядку показа'),
          ),
          sent: v.optional(
            v.pipe(
              v.object({
                written: sentRows('О ком отзыв стоит: исправить или снять'),
                unwritten: sentRows(
                  'О ком отзыва нет или он снят: написать, в том числе заново',
                ),
              }),
              v.description('Ходы после «Готово»; нет — ещё не отправлено'),
            ),
          ),
        }),
        v.description('Окно; закрылось без «Готово» или его нет — поля нет'),
      ),
    ),
  }),
  actions: {
    open: {
      label: 'Написать отзыв',
      description: 'Ввод отзыва человеку из строки списка.',
      hint: 'Откроется ввод отзыва выбранному человеку',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.recipients', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewWordsScreenDef],
    },
    finish: {
      label: '✅ Готово',
      description:
        'Отправляет всё записанное; исправить или снять отзыв можно и потом, но прежний текст останется виден. Повтор безвреден.',
      hint: 'Отправить отзывы: без этого их никто не увидит',
      uc: FinishAnswerUcDef,
    },
    revise: {
      label: '✏️ Исправить',
      description: 'Новый текст отправленного отзыва.',
      hint: 'Исправить отзыв: прежний текст останется виден',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.sent.written', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewRevisionScreenDef],
    },
    takeBack: {
      label: '🚫 Снять',
      description: 'К вопросу, снять ли отзыв об этом человеке.',
      hint: 'Снять отзыв: прежний текст останется виден',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.sent.written', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewTakeBackScreenDef],
    },
    rewrite: {
      label: '✍️ Написать',
      description: 'Отзыв после «Готово»: впервые или заново вместо снятого.',
      hint: 'Написать отзыв: он уйдёт сразу',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.sent.unwritten', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewRevisionScreenDef],
    },
    hub: {
      label: '↩️ Мои отзывы',
      description: 'Все окна человека с первой страницы.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
  },
  catches: [
    AnswerErrors.NOT_ASKED,
    RoundErrors.CLOSED,
    CoreErrors.SERVICE_UNAVAILABLE,
  ],
  notes: {
    notFinished: {
      label:
        'Не отправлено: часть школы не отвечает. Нажми «Готово» ещё раз через пару минут.',
      description: 'polis не ответил на «Готово»; записанное цело.',
    },
  },
  examples: {
    student: {
      label: 'До первого отзыва',
      description: 'Студент закончил учёбу: ментор и двое соучеников.',
      params,
      data: { status: 'open', campaign: STUDENT_ROUND },
    },
    written: {
      label: 'Отзыв записан, не отправлен',
      description: 'Ментору написано, «Готово» ещё не нажато.',
      params,
      data: { status: 'open', campaign: WRITTEN_ROUND },
    },
    sent: {
      label: 'Отправлено, ждём второго',
      description: '«Готово» нажато, ментор ещё не ответил.',
      params,
      data: { status: 'sent', campaign: SENT_ROUND },
    },
    opened: {
      label: 'Отправлено, отзывы открыты',
      description: 'Ответили оба или окно закрылось.',
      params,
      data: { status: 'opened', campaign: SENT_ROUND },
    },
    takenBack: {
      label: 'Отзыв снят',
      description: 'Окно закрылось, отзыв ментору автор снял: пишут заново.',
      params,
      data: { status: 'opened', campaign: TAKEN_BACK_ROUND },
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
    mentorWritten: {
      label: 'Ментор, отзыв записан',
      description: 'Отзыв о студенте записан, но не отправлен.',
      params,
      data: { status: 'open', campaign: MENTOR_WRITTEN },
    },
    mentorSent: {
      label: 'Ментор, отправлено',
      description: 'Ментор нажал «Готово», студент ещё не ответил.',
      params,
      data: { status: 'sent', campaign: MENTOR_SENT },
    },
    unnamed: {
      label: 'Адресат без имени',
      description: 'Профиль не найден: в строке только роль.',
      params,
      data: {
        status: 'open',
        campaign: {
          ...LEFT_ROUND,
          recipients: [
            {
              userId: MENTOR,
              label: 'Адресат',
              role: 'mentor',
              hasMyReview: false,
            },
          ],
        },
      },
    },
    closed: {
      label: 'Закрылось по сроку',
      description: 'Срок вышел, «Готово» не нажато.',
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
