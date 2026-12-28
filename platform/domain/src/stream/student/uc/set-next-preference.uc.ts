import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentRules } from '../student.rules';

/**
 * Выбор «что дальше» выпускника: за себя при известном потоке — `allowAll`,
 * id записи во входе нет, чужую не назвать. Запись находит `OwnStudentDqs`;
 * кто и что может выбрать — `StudentAr.choosePreference` (отсюда `NOT_COMPLETED`
 * и `NEXT_NOT_ALLOWED`, экран берёт из них причину отключения кнопки).
 */
export const SetNextPreferenceUcDef = UseCaseDef.define({
  name: 'setNextPreference',
  label: 'Выбрать, что дальше',
  description:
    'Записывает пожелание выпускника о следующем шаге обучения: учиться дальше, повторить модуль или пока не решать.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  rules: [StudentRules.rules.noBegun],
  input: v.object({
    streamId: F.uuid('потока'),
    preference: F.picklist(
      ['wants_next', 'wants_repeat', 'undecided'],
      'пожелания о следующем шаге обучения',
    ),
  }),
  output: v.object({
    changed: F.boolean('Выбор что-то изменил'),
  }),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StudentErrors.NOT_COMPLETED,
    StudentErrors.NEXT_NOT_ALLOWED,
  ],
  emits: [StudentEvents.nextPreferenceChosen],
});
