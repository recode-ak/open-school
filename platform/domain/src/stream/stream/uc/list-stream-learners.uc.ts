import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef } from '../stream.ar';

/**
 * Учащиеся потока: записи «учится» (`StudentAr.isLearning`) этого потока,
 * `userId` без повторов — получатели сообщения о старте. Зачисленные в
 * потоке без шагов запуском не меняются и в ответ не входят. Выход — массив
 * объектов: так его читают получатели `from: 'query'` в `dmg-ui`. `allowAll`:
 * вызывает только система.
 */
export const ListStreamLearnersUcDef = UseCaseDef.define({
  name: 'listStreamLearners',
  label: 'Учащиеся потока',
  description:
    'Студенты, которые учатся в потоке: без зачисленных, ушедших, заявок и выпускников, без повторов; потока нет — пусто.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.pipe(
    v.array(
      v.object({
        userId: v.pipe(
          F.uuid('получателя'),
          v.description('Студент, который учится в потоке'),
        ),
      }),
    ),
    v.description('Учащиеся потока без повторов; некому — пусто'),
  ),
  errors: [],
});
