import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import { PolicyDef, type ReadonlyAr, Rule } from 'dmg-core';
import type { StudentAr } from '../student/student.ar';
import type { StreamAr } from './stream.ar';

/** Субъект прав потока: вопросы ролей — у `OpenSchoolSubject`. */
type StreamSubject = Pick<
  OpenSchoolSubject,
  'uuid' | 'isSchoolMentor' | 'isSchoolOrganizer' | 'isModerator'
>;

/** Контекст прав на поток: поток, над которым действие. */
export type StreamCtx = { readonly stream: ReadonlyAr<StreamAr> };

/** Контекст чтения материалов потока: поток и запись вызывающего в нём, если есть. */
export type StreamContentCtx = StreamCtx & {
  readonly student: ReadonlyAr<StudentAr> | undefined;
};

/** Контекст чтения шага по снимку: контекст материалов и шаг. */
export type StreamStepCtx = StreamContentCtx & { readonly stepId: string };

const canCreate = Rule.of({
  name: 'canCreate',
  label: 'Ментор школы',
  denyMessage: 'Создать поток может ментор школы',
  check: (subject: StreamSubject) => subject.isSchoolMentor(),
});

const isStreamMentor = Rule.of({
  name: 'isStreamMentor',
  label: 'Ментор потока',
  denyMessage: 'Недостаточно прав для управления потоком',
  check: (subject: StreamSubject, ctx: StreamCtx) =>
    ctx.stream.isMentoredBy(subject.uuid),
});

const isModerator = Rule.of({
  name: 'isModerator',
  label: 'Модератор',
  denyMessage: 'Недостаточно прав для управления потоком',
  check: (subject: StreamSubject) => subject.isModerator(),
});

const isSchoolOrganizer = Rule.of({
  name: 'isSchoolOrganizer',
  label: 'Организатор школы',
  denyMessage: 'Недостаточно прав для правки потока',
  check: (subject: StreamSubject) => subject.isSchoolOrganizer(),
});

const CONTENT_DENIED = 'Нет доступа к материалам потока';

const isStreamStudent = Rule.of({
  name: 'isStreamStudent',
  label: 'Студент потока',
  denyMessage: CONTENT_DENIED,
  check: (subject: StreamSubject, { stream, student }: StreamContentCtx) =>
    student?.isOwnedBy(subject.uuid) === true &&
    student.belongsToStream(stream.uuid) &&
    student.isMember(),
});

const hasIssuedStep = Rule.of({
  name: 'hasIssuedStep',
  label: 'Студент потока, шаг в его прогрессе',
  denyMessage: 'Шаг ещё не пройден и не выдан',
  check: (subject: StreamSubject, ctx: StreamStepCtx) =>
    isStreamStudent.check(subject, ctx) &&
    ctx.student?.hasIssued(ctx.stepId) === true,
});

/**
 * Права на потоки. Создаёт поток ментор школы по списку сборки (модератор
 * без списка — нет, как в legacy); управляет ментор потока или модератор;
 * правит настройки ментор потока, организатор школы или модератор.
 * Записи потока в polis видит на своём экране и стирает только ментор потока
 * (`canManageRecords`).
 * Заявки в поток видит и решает только ментор потока (`canDecideRequests`;
 * согласовано с `StudentPolicy.canDecideRequest`: модератор не решает).
 * Чтение потока открыто всем — `allowAll` в Def UC; материалы по снимку
 * (`canReadContent`) — участнику потока (с любым исходом; заявка и
 * отклонённая заявка — не участник), его ментору и модератору.
 */
export const StreamPolicy = PolicyDef.define({
  name: 'stream',
  label: 'Права на потоки',
  description:
    'Кто создаёт поток — ментор школы; кто управляет потоком — его ментор или модератор; кто правит настройки и видит кодовое слово — его ментор, организатор школы или модератор; кто разбирает записи потока в polis — его ментор; кто читает материалы потока — его студент (не по заявке), ментор или модератор.',
  rules: {
    canCreate,
    canManage: Rule.anyOf(
      {
        name: 'canManage',
        label: 'Ментор потока или модератор',
        denyMessage: 'Недостаточно прав для управления потоком',
      },
      isStreamMentor,
      isModerator,
    ),
    canDecideRequests: Rule.anyOf(
      {
        name: 'canDecideRequests',
        label: 'Ментор потока',
        denyMessage: 'Недостаточно прав для просмотра заявок в поток',
      },
      isStreamMentor,
    ),
    canManageRecords: Rule.anyOf(
      {
        name: 'canManageRecords',
        label: 'Ментор потока',
        denyMessage: 'Записи потока в polis разбирает его ментор',
      },
      isStreamMentor,
    ),
    canEdit: Rule.anyOf(
      {
        name: 'canEdit',
        label: 'Ментор потока, организатор школы или модератор',
        denyMessage: 'Недостаточно прав для правки потока',
      },
      isStreamMentor,
      isSchoolOrganizer,
      isModerator,
    ),
    canReadContent: Rule.anyOf(
      {
        name: 'canReadContent',
        label: 'Студент потока, ментор потока или модератор',
        denyMessage: CONTENT_DENIED,
      },
      isStreamStudent,
      isStreamMentor,
      isModerator,
    ),
    canReadStep: Rule.anyOf(
      {
        name: 'canReadStep',
        label: 'Студент потока с выданным шагом, ментор потока или модератор',
        denyMessage: CONTENT_DENIED,
      },
      hasIssuedStep,
      isStreamMentor,
      isModerator,
    ),
  },
});
