import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef } from '../stream.ar';
import { StreamState } from '../stream.state';

const { entries } = StreamState;

/**
 * Ментор потока — получатель уведомлений по потоку («Новый студент»,
 * «Студент не занимается — скоро запись»). Выход — массив объектов: так его читают получатели
 * `from: 'query'` в `dmg-ui`. Ментор у потока один, поэтому элементов 0 или
 * 1, а потока нет — `[]` (не ошибка): получателей просто нет.
 *
 * `allowAll`: ответ не зависит от субъекта, вызывающий — только система.
 */
export const ListStreamMentorsUcDef = UseCaseDef.define({
  name: 'listStreamMentors',
  label: 'Ментор потока',
  description:
    'Ментор потока — для получателей уведомлений о студентах этого потока; потока нет — пусто.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.pipe(
    v.array(v.object({ mentorId: entries.mentorId })),
    v.description('Ментор потока; потока нет — пусто'),
  ),
  errors: [],
});
