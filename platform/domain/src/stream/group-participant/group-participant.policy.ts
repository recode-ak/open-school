import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import { PolicyDef, Rule } from 'dmg-core';

/** Субъект прав по группе студентов: вопросы ролей — у `OpenSchoolSubject`. */
type GroupParticipantSubject = Pick<
  OpenSchoolSubject,
  'uuid' | 'isSchoolOrganizer' | 'isModerator'
>;

const isSchoolOrganizer = Rule.of({
  name: 'isSchoolOrganizer',
  label: 'Организатор школы',
  denyMessage: 'Решать по группе студентов может организатор школы',
  check: (subject: GroupParticipantSubject) => subject.isSchoolOrganizer(),
});

const isModerator = Rule.of({
  name: 'isModerator',
  label: 'Модератор',
  denyMessage: 'Решать по группе студентов может организатор школы',
  check: (subject: GroupParticipantSubject) => subject.isModerator(),
});

/**
 * Права по заявкам и посторонним в группе студентов школы:
 * организатор школы по списку сборки или модератор. Роль `ORGANIZER` в
 * записи без списка школы права не даёт.
 */
export const GroupParticipantPolicy = PolicyDef.define({
  name: 'groupParticipant',
  label: 'Права по группе студентов школы',
  description:
    'Кто решает по заявкам и посторонним в группе студентов: организатор школы или модератор.',
  rules: {
    canDecide: Rule.anyOf(
      {
        name: 'canDecide',
        label: 'Организатор школы или модератор',
        denyMessage: 'Решать по группе студентов может организатор школы',
      },
      isSchoolOrganizer,
      isModerator,
    ),
  },
});
