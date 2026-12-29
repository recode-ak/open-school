import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import { PolicyDef, type ReadonlyAr, Rule } from 'dmg-core';
import type { StreamAr } from '../stream/stream.ar';
import type { StudentAr } from './student.ar';

/** Субъект прав студента: вопросы ролей — у `OpenSchoolSubject`. */
type StudentSubject = Pick<OpenSchoolSubject, 'uuid' | 'isModerator'>;

/** Контекст прав на запись студента. */
export type StudentCtx = { readonly student: ReadonlyAr<StudentAr> };

/** Контекст прав ментора потока над студентом: запись и её поток. */
export type StudentStreamCtx = StudentCtx & {
  readonly stream: ReadonlyAr<StreamAr>;
};

/** Правило «сам студент» под своим именем и текстом отказа. */
const ownRecord = (name: string, denyMessage: string) =>
  Rule.of({
    name,
    label: 'Сам студент',
    denyMessage,
    check: (subject: StudentSubject, ctx: StudentCtx) =>
      ctx.student.isOwnedBy(subject.uuid),
  });

const isSelf = ownRecord(
  'isSelf',
  'Отметить шаг, вести занятие, выйти из потока или попроситься обратно может только сам студент',
);

const isStreamMentor = (denyMessage: string) =>
  Rule.of({
    name: 'isStreamMentor',
    label: 'Ментор потока',
    denyMessage,
    check: (subject: StudentSubject, ctx: StudentStreamCtx) =>
      ctx.stream.isMentoredBy(subject.uuid),
  });

const isModerator = (denyMessage: string) =>
  Rule.of({
    name: 'isModerator',
    label: 'Модератор',
    denyMessage,
    check: (subject: StudentSubject) => subject.isModerator(),
  });

const mentorOrAdmin = (name: string, denyMessage: string) =>
  Rule.anyOf(
    { name, label: 'Ментор потока или модератор', denyMessage },
    isStreamMentor(denyMessage),
    isModerator(denyMessage),
  );

const selfOrMentor = (name: string, denyMessage: string) =>
  Rule.anyOf(
    { name, label: 'Сам студент или ментор потока', denyMessage },
    isSelf,
    isStreamMentor(denyMessage),
  );

const mentorOnly = (name: string, denyMessage: string) =>
  Rule.anyOf(
    { name, label: 'Ментор потока', denyMessage },
    isStreamMentor(denyMessage),
  );

/**
 * Права на студента. Завершать шаг, вести занятие, выходить из потока и
 * проситься обратно может сам студент (`isSelf`; в легаси шаг не
 * проверялся); паузу берёт только сам студент (`canPause` — свой текст
 * отказа). Указывать исход — ментор потока студента или модератор;
 * решать по заявке в идущий поток и по просьбе вернуться (`canDecideRequest`),
 * возвращать выбывшего и «Напомнить позже» о не занимающемся — только ментор потока
 * (модератор не решает: ментор иначе не узнал бы об этом). Простой записи видят
 * сам студент и ментор потока, сколько запись ждёт решения — сам студент. Учёбу никто, кроме самого студента, не
 * заканчивает: запись «перестал учиться» делает платформа (D-OS-23). Прочие
 * запросы чтения — `allowAll`.
 */
export const StudentPolicy = PolicyDef.define({
  name: 'student',
  label: 'Права на студентов',
  description:
    'Кто завершает шаги, ведёт занятие, выходит из потока и просится обратно — сам студент; паузу берёт только сам студент; кто указывает исход — ментор потока или модератор; кто решает по заявке в поток и по просьбе вернуться, возвращает выбывшего и оставляет не занимающегося — только ментор потока; простой записи видят сам студент и ментор потока; сколько запись ждёт решения, что записано о его днях в polis и что из этого стереть — сам студент.',
  rules: {
    isSelf,
    canPause: ownRecord('canPause', 'Паузу берёт только сам студент'),
    canComplete: mentorOrAdmin(
      'canComplete',
      'Недостаточно прав для завершения студента',
    ),
    canDecideRequest: mentorOnly(
      'canDecideRequest',
      'Недостаточно прав для решения по заявке или просьбе вернуться',
    ),
    canReinstate: mentorOnly(
      'canReinstate',
      'Недостаточно прав для возврата студента в поток',
    ),
    canKeep: mentorOnly(
      'canKeep',
      'Выбрать напоминание может только ментор потока',
    ),
    canSeeWait: ownRecord(
      'canSeeWait',
      'Сколько ждёт запись, видит только сам студент',
    ),
    canManageReports: ownRecord(
      'canManageReports',
      'Записи о днях студента смотрит и стирает только он сам',
    ),
    canSeeIdle: selfOrMentor(
      'canSeeIdle',
      'Простой студента видят только сам студент и ментор потока',
    ),
  },
});
