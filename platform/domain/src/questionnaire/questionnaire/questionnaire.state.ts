import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';
import { LikertQuestionPoolSchema } from './likert/likert-question';
import { QuestionnairePoolSchema } from './question';

/** Статус анкеты: приглашение, заполнение, завершение, прерывание. */
export const QuestionnaireStatus = F.picklist(
  ['invited', 'in_progress', 'completed', 'abandoned'],
  'Статус анкеты',
);

/**
 * Причина прерывания анкеты: пользователем; `timeout` — по простою, только у
 * лежащих записей: по простою анкета больше не закрывается.
 */
export const AbandonReason = F.picklist(
  ['by_user', 'timeout'],
  'Причина прерывания анкеты',
);

/** Ответ на вопрос с флагом `sensitive`: значение под `F.sensitive`. */
const SensitiveAnswerVo = v.object({
  questionCode: F.string('Код вопроса'),
  answerCode: F.sensitive(F.string('Код ответа')),
  answerText: v.optional(F.sensitive(F.string('Текст свободного ответа'))),
  answeredAt: F.timestamp('ответа'),
  sensitive: v.pipe(
    v.literal(true),
    v.description('Вопрос помечен `sensitive`: значение ответа скрыто в логе'),
  ),
});

/** Ответ на вопрос без флага: значение открыто; ключа `sensitive` нет или `false`. */
const OpenAnswerVo = v.object({
  questionCode: F.string('Код вопроса'),
  answerCode: F.string('Код ответа'),
  answerText: v.optional(F.string('Текст свободного ответа')),
  answeredAt: F.timestamp('ответа'),
  sensitive: v.optional(
    v.pipe(v.literal(false), v.description('Вопрос не помечен `sensitive`')),
  ),
});

/**
 * Ответ на вопрос анкеты: коды через запятую для multiple-вопроса. Ветка — по
 * флагу `sensitive` вопроса; запись без ключа читается открытой веткой.
 */
export const AnswerVo = v.variant('sensitive', [
  SensitiveAnswerVo,
  OpenAnswerVo,
]);

export type AnswerVo = v.InferOutput<typeof AnswerVo>;

const baseEntries = {
  ...BaseEntityFields,
  respondentId: F.uuid('респондента'),
  status: QuestionnaireStatus,
  currentQuestionCode: v.pipe(
    v.nullable(v.pipe(v.string(), v.nonEmpty())),
    v.description(
      'Код текущего вопроса; null — вопроса нет (приглашение или завершение)',
    ),
  ),
  answers: v.pipe(v.array(AnswerVo), v.description('Полученные ответы')),
  ownerInfo: v.pipe(
    v.record(v.string(), v.unknown()),
    v.description(
      'Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету», чтение ответов анкеты курса), прочее модуль не толкует и передаёт как есть',
    ),
  ),
  continueInvitedAt: F.service(
    v.optional(
      v.pipe(
        F.timestamp('первого напоминания'),
        v.description(
          'Когда отправлено первое напоминание продолжить анкету (сутки простоя)',
        ),
      ),
    ),
  ),
  continueReinvitedAt: F.service(
    v.optional(
      v.pipe(
        F.timestamp('второго напоминания'),
        v.description(
          'Когда отправлено второе напоминание продолжить анкету (неделя простоя)',
        ),
      ),
    ),
  ),
  awaitingClarification: v.optional(
    v.pipe(
      v.literal(true),
      v.description(
        'Ждётся уточнение к выбранному варианту текущего вопроса; ключа нет — шага нет',
      ),
    ),
  ),
  completedAt: v.pipe(
    v.nullable(F.timestamp('завершения')),
    v.description('Когда анкета завершена; null — не завершена'),
  ),
  abandonReason: v.optional(
    v.pipe(AbandonReason, v.description('Причина прерывания анкеты')),
  ),
};

/** Обычная анкета: пул вопросов с выбором и свободным вводом. */
export const StandardQuestionnaireState = v.object({
  ...baseEntries,
  kind: v.pipe(v.literal('standard'), v.description('Вид анкеты: обычная')),
  questionPool: v.pipe(
    QuestionnairePoolSchema,
    v.description('Пул вопросов обычной анкеты'),
  ),
});

/** Likert-анкета: вопросы со шкалой 1–5 и маппингом на метрики. */
export const LikertQuestionnaireState = v.object({
  ...baseEntries,
  kind: v.pipe(v.literal('likert'), v.description('Вид анкеты: likert')),
  questionPool: v.pipe(
    LikertQuestionPoolSchema,
    v.description('Пул likert-вопросов'),
  ),
});

/**
 * Состояние анкеты: ветка по `kind`. Отсутствующий `updatedAt` подставляется из `createdAt` при разборе
 * `QuestionnaireArDef.state`.
 */
export const QuestionnaireState = v.variant('kind', [
  StandardQuestionnaireState,
  LikertQuestionnaireState,
]);

export type QuestionnaireState = v.InferOutput<typeof QuestionnaireState>;

/**
 * Анкета наружу: состояние без данных владельца, даты — числа UTC (DOM-17).
 * `ownerInfo` нужен только владельцу, он получает его в событиях.
 */
export const QuestionnaireView = v.variant('kind', [
  v.omit(StandardQuestionnaireState, ['ownerInfo']),
  v.omit(LikertQuestionnaireState, ['ownerInfo']),
]);

export type QuestionnaireView = v.InferOutput<typeof QuestionnaireView>;
