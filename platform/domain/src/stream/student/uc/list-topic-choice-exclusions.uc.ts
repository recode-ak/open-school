import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';
import { ListGroupExclusionsUcDef } from './list-group-exclusions.uc';

/**
 * Кого известить о выводе из группы по смене выбора «что дальше» —
 * получатели уведомления `topicGroupExcludedOnChoice`. Вход — `studentId` из
 * `nextPreferenceChosen`. Тот же вывод, что у `ListGroupExclusionsUcDef`, но
 * только если тема потока записи удалена: сообщение говорит «тема удалена», а
 * у выпускника, убранного при пересмотре, тема может быть жива (V1 ревью Ф4).
 * Само исключение — реакция сообщества по `ListGroupExclusionsUcDef`.
 */
export const ListTopicChoiceExclusionsUcDef = UseCaseDef.define({
  name: 'listTopicChoiceExclusions',
  label: 'Кого известить о выводе после смены выбора',
  description:
    'Кому написать о выводе из группы студентов после смены выбора «что дальше»: пользователю записи, если тема её потока удалена и оснований остаться нет; иначе пусто.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ studentId: F.uuid('записи студента') }),
  output: ListGroupExclusionsUcDef.output,
  errors: [],
});
