import {
  CampaignAuthorRoleSchema,
  CampaignContextSchema,
  REVIEW_TEXT_MAX_LENGTH,
  ReviewTextSchema,
  StudentOutcomeSchema,
} from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  GetMyAnswerUcDef,
  RoundErrors,
  SaveAnswerUcDef,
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
  STREAM_TITLE,
  STUDENT,
} from './review-examples';
import { ReviewGuideScreenDef } from './review-guide.screen';
import { ReviewRoundScreenDef } from './review-round.screen';
import {
  EXAMPLE_CLOSES_AT,
  REVIEW_ROUND_STATUSES,
  ReviewRoundFields,
} from './review-round-data';

const review = v.object({
  title: v.optional(
    v.pipe(
      v.string(),
      v.description('Название потока; нет — сервис не ответил'),
    ),
  ),
  context: CampaignContextSchema,
  myRole: CampaignAuthorRoleSchema,
  recipientRole: ReviewRecipientRole,
  part: v.pipe(v.string(), v.description('Часть листа, где о нём спрашивают')),
  name: v.optional(
    v.pipe(v.string(), v.description('Имя адресата; нет — не найдено')),
  ),
  subjectOutcome: StudentOutcomeSchema,
  currentText: v.optional(
    F.sensitive(
      v.pipe(
        v.string(),
        v.description('Мой записанный отзыв, ещё не «Готово»'),
      ),
    ),
  ),
});

const BASE = {
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  recipientRole: 'student',
  part: 'classmates',
  name: 'Пётр Ким',
  subjectOutcome: 'completed_passed',
} as const;

const TO_MENTOR = {
  ...BASE,
  recipientRole: 'mentor',
  part: 'mentor',
  name: 'Анна Ли',
} as const;

const CURRENT = 'Помогал разбираться с асинхронностью, спасибо за терпение.';

const LONG_TEXT = 'Спасибо за совместную работу над проектом. '
  .repeat(100)
  .slice(0, REVIEW_TEXT_MAX_LENGTH);

const params = (recipientId: string) => ({
  campaignId: CAMPAIGN_A,
  recipientId,
});

/**
 * Ввод отзыва: текст отправляют сообщением, и он ложится черновиком — увидят
 * его после «Готово» в окне, куда экран и возвращает. Имя и ключи адреса
 * прежние — для кнопок старых сообщений.
 */
export const ReviewWordsScreenDef = ScreenDef.define({
  name: 'reviewInput',
  label: 'Отзыв',
  description:
    'Ввод отзыва одному человеку до «Готово»: текст можно переписать, и прежний никто не увидит.',
  hint: 'Напиши отзыв — он уйдёт, когда нажмёшь «Готово»',
  params: v.strictObject({
    campaignId: F.uuid('строки спрошенного — чей это ответ в круге отзывов'),
    recipientId: F.uuid('адресата отзыва'),
  }),
  reads: [GetMyAnswerUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: v.pipe(
      v.picklist([...REVIEW_ROUND_STATUSES, 'noRecipient']),
      v.description(
        'Окно, как на его экране; ещё — о таком человеке здесь не спрашивают',
      ),
    ),
    closesAt: v.optional(ReviewRoundFields.closesAt),
    review: v.optional(review),
  }),
  actions: {
    write: {
      label: '✍️ Написать',
      description: 'Записывает отзыв черновиком; повтор переписывает текст.',
      hint: 'Просто отправь текст отзыва сообщением',
      uc: SaveAnswerUcDef,
      input: v.object({
        text: v.pipe(
          // Описание — до преобразования: после него граф его не видит.
          F.sensitive(v.pipe(v.string(), v.description('Текст отзыва'))),
          v.transform((text) => text.trim()),
          ReviewTextSchema,
        ),
      }),
    },
    guide: {
      label: '❔ Как писать отзыв',
      description: 'Справка по отзыву.',
      hint: 'Короткие принципы честного и полезного отзыва',
      to: (): readonly AnyScreenDef[] => [ReviewGuideScreenDef],
    },
    toRound: {
      label: '↩️ К окну отзывов',
      description: 'Окно, где отправленный отзыв исправляют и снимают.',
      hint: 'Исправить или снять отзыв можно в окне отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
    hub: {
      label: '↩️ Мои отзывы',
      description: 'Все окна человека с первой страницы.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
  },
  primary: 'write',
  catches: [
    AnswerErrors.NOT_ASKED,
    AnswerErrors.FINISHED,
    RoundErrors.CLOSED,
    CoreErrors.SERVICE_UNAVAILABLE,
  ],
  notes: {
    notWritten: {
      label:
        'Отзыв не записан: часть школы не отвечает. Сохрани текст и отправь его ещё раз через пару минут.',
      description: 'polis не ответил: текст остался только у человека.',
    },
  },
  exits: {
    written: {
      label: '📝 Отзыв записан',
      description: 'Черновик записан: дальше — «Готово» в окне отзывов.',
      note: false,
    },
  },
  examples: {
    toPeer: {
      label: 'Соученику',
      description: 'Студент пишет соученику впервые.',
      params: params(PEER_A),
      data: { status: 'open', closesAt: EXAMPLE_CLOSES_AT, review: BASE },
    },
    toMentor: {
      label: 'Ментору',
      description: 'Студент закончил учёбу и пишет ментору.',
      params: params(MENTOR),
      data: { status: 'open', closesAt: EXAMPLE_CLOSES_AT, review: TO_MENTOR },
    },
    toMentorLeft: {
      label: 'Ментору, ушёл',
      description: 'Студент ушёл из потока и пишет ментору.',
      params: params(MENTOR),
      data: {
        status: 'open',
        closesAt: EXAMPLE_CLOSES_AT,
        review: { ...TO_MENTOR, subjectOutcome: 'dropped' },
      },
    },
    mentorToStudent: {
      label: 'Ментор студенту',
      description: 'Ментор пишет о студенте.',
      params: params(STUDENT),
      data: {
        status: 'open',
        closesAt: EXAMPLE_CLOSES_AT,
        review: {
          ...BASE,
          myRole: 'mentor',
          part: 'student',
          name: 'Иван Соколов',
        },
      },
    },
    rewrite: {
      label: 'Переписать',
      description: 'Отзыв записан: показан текущий текст.',
      params: params(PEER_A),
      data: {
        status: 'open',
        closesAt: EXAMPLE_CLOSES_AT,
        review: { ...BASE, currentText: CURRENT },
      },
    },
    rewriteLong: {
      label: 'Переписать, предельный текст',
      description: 'Текст, имя и название предельной длины: цитата усекается.',
      params: params(PEER_A),
      data: {
        status: 'open',
        closesAt: EXAMPLE_CLOSES_AT,
        review: {
          ...BASE,
          title: 'Очень длинное название потока курса '.repeat(3).slice(0, 80),
          name: 'Очень Длинное Имя Соученика '.repeat(2).slice(0, 40),
          currentText: LONG_TEXT,
        },
      },
    },
    untitled: {
      label: 'Поток и имя не прочитаны',
      description: 'Вместо названия — слова об этом, вместо имени — роль.',
      params: params(PEER_A),
      data: {
        status: 'open',
        closesAt: EXAMPLE_CLOSES_AT,
        review: {
          context: 'stream_fate',
          myRole: 'subject',
          recipientRole: 'student',
          part: 'classmates',
          subjectOutcome: 'completed_passed',
          currentText: CURRENT,
        },
      },
    },
    sent: {
      label: 'Уже отправлено',
      description: '«Готово» нажато: исправляют и снимают из окна отзывов.',
      params: params(PEER_A),
      data: { status: 'sent', closesAt: EXAMPLE_CLOSES_AT },
    },
    opened: {
      label: 'Отзывы открыты',
      description: 'Отправлено, и окно закрылось.',
      params: params(PEER_A),
      data: { status: 'opened', closesAt: EXAMPLE_CLOSES_AT },
    },
    closed: {
      label: 'Закрылось по сроку',
      description: 'Срок вышел, писать поздно.',
      params: params(PEER_A),
      data: { status: 'closed', closesAt: EXAMPLE_CLOSES_AT },
    },
    returned: {
      label: 'Закрыто возвратом',
      description: 'Студент вернулся к учёбе, и школа закрыла окно об уходе.',
      params: params(PEER_A),
      data: { status: 'returned', closesAt: EXAMPLE_CLOSES_AT },
    },
    missing: {
      label: 'Старая кнопка',
      description: 'Кнопка вела в прежнее окно; у чужого окна вид тот же.',
      params: params(PEER_A),
      data: { status: 'missing' },
    },
    noRecipient: {
      label: 'Адресата нет',
      description: 'О таком человеке в этом окне не спрашивают.',
      params: params(PEER_A),
      data: { status: 'noRecipient', closesAt: EXAMPLE_CLOSES_AT },
    },
  },
});
