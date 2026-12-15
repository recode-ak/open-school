import type { UserAr } from '@o-scl/domain/user/contract';
import { PolicyDef, type ReadonlyAr, Rule } from 'dmg-core';
import type { StreamAr } from '../stream/stream.ar';
import type { StudentAr } from './student.ar';

/** Субъект прав студента: вопросы ролей — у `UserAr` (D-69). */
type StudentSubject = Pick<ReadonlyAr<UserAr>, 'uuid' | 'isAdmin'>;

/** Контекст прав на запись студента. */
export type StudentCtx = { readonly student: ReadonlyAr<StudentAr> };

/** Контекст прав ментора потока над студентом: запись и её поток. */
export type StudentStreamCtx = StudentCtx & {
  readonly stream: ReadonlyAr<StreamAr>;
};

const isSelf = Rule.of({
  name: 'isSelf',
  label: 'Сам студент',
  denyMessage:
    'Отметить шаг, вести занятие или выйти из потока может только сам студент',
  check: (subject: StudentSubject, ctx: StudentCtx) =>
    ctx.student.isOwnedBy(subject.uuid),
});

const isStreamMentor = (denyMessage: string) =>
  Rule.of({
    name: 'isStreamMentor',
    label: 'Ментор потока',
    denyMessage,
    check: (subject: StudentSubject, ctx: StudentStreamCtx) =>
      ctx.stream.isMentoredBy(subject.uuid),
  });

const isAdmin = (denyMessage: string) =>
  Rule.of({
    name: 'isAdmin',
    label: 'Администратор',
    denyMessage,
    check: (subject: StudentSubject) => subject.isAdmin(),
  });

const mentorOrAdmin = (name: string, denyMessage: string) =>
  Rule.anyOf(
    { name, label: 'Ментор потока или администратор', denyMessage },
    isStreamMentor(denyMessage),
    isAdmin(denyMessage),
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
 * Права на студента. Завершать шаг, вести занятие и выходить из потока может
 * сам студент (`isSelf`; в legacy шаг не проверялся). Указывать исход,
 * снимать с учёбы — ментор потока студента или администратор; решать по заявке
 * в идущий поток, возвращать выбывшего и «Оставить» не занимающегося — только
 * ментор потока (админ не решает: ментор иначе не узнал бы об этом). Простой
 * записи видят сам студент и ментор потока. Прочие запросы чтения — `allowAll`.
 */
export const StudentPolicy = PolicyDef.define({
  name: 'student',
  label: 'Права на студентов',
  description:
    'Кто завершает шаги, ведёт занятие и выходит из потока — сам студент; кто указывает исход и снимает с учёбы — ментор потока или администратор; кто решает по заявке в поток, возвращает выбывшего и оставляет не занимающегося — только ментор потока; простой записи видят сам студент и ментор потока.',
  rules: {
    isSelf,
    canComplete: mentorOrAdmin(
      'canComplete',
      'Недостаточно прав для завершения студента',
    ),
    canMarkAbandoned: mentorOrAdmin(
      'canMarkAbandoned',
      'Недостаточно прав для снятия студента с учёбы',
    ),
    canDecideRequest: mentorOnly(
      'canDecideRequest',
      'Недостаточно прав для решения по заявке',
    ),
    canReinstate: mentorOnly(
      'canReinstate',
      'Недостаточно прав для возврата студента в поток',
    ),
    canKeep: mentorOnly(
      'canKeep',
      'Оставить студента может только ментор потока',
    ),
    canSeeIdle: selfOrMentor(
      'canSeeIdle',
      'Простой студента видят только сам студент и ментор потока',
    ),
  },
});
