import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { STUDENT_GROUP_KEY } from '../../student-group.const';
import { StudentArDef } from '../student.ar';

/**
 * Кого исключить из группы студентов — query реакции сообщества `exclude`
 * (D-UI-59) и получатели сообщения о выводе после «Убрать»
 * (`alumniGroupExcluded`). Вход — `studentId` из событий `abandoned`,
 * `nextPreferenceChosen` и `alumniRemoved`; цель исключения в нём не
 * передаётся: её берёт из записи `GroupExclusionsDqs` (у записи, убранной при
 * пересмотре, — только если её убрали последней, П-7).
 * Вызывается без субъекта, поэтому проверяет текущее состояние сам: повтор
 * устаревшего события не исключает вернувшегося. Выход — массив объектов: так
 * его читают `targets` реакции в `dmg-ui`.
 */
export const ListGroupExclusionsUcDef = UseCaseDef.define({
  name: 'listGroupExclusions',
  label: 'Кого исключить из группы студентов',
  description:
    'Кого исключить из группы студентов школы по уходу, смене выбора или «Убрать» при пересмотре: пользователя записи, если у него нет оснований остаться (из записей, убранных одним «Убрать», — по последней); основание есть или записи нет — пусто.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ studentId: F.uuid('записи студента') }),
  output: v.pipe(
    v.array(
      v.object({
        community: v.pipe(
          v.literal(STUDENT_GROUP_KEY),
          v.description('Ключ сообщества группы студентов школы'),
        ),
        person: F.uuid('исключаемого'),
      }),
    ),
    v.description(
      'Кого исключить: ушедший без оснований остаться; иначе пусто',
    ),
  ),
  errors: [],
});
