import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { StreamPolicy } from '../../stream/stream.policy';
import { StudentArDef } from '../student.ar';

/**
 * Ждущие решения заявки потока и просьбы ушедших вернуться для его ментора
 * (`StreamPolicy.canDecideRequests`): `StreamMembersDqs.requests`, старые
 * первыми; `requestedAt` — момент подачи (`enrolledAt` заявки, дата просьбы),
 * `return` — просьба вернуться.
 */
export const ListEnrollmentRequestsUcDef = UseCaseDef.define({
  name: 'listEnrollmentRequests',
  label: 'Заявки в поток',
  description:
    'Заявки в идущий поток и просьбы ушедших вернуться, по которым ментор ещё не решил, — давние первыми.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StreamPolicy.rules.canDecideRequests,
  visible: true,
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.object({
    requests: v.pipe(
      v.array(
        v.object({
          studentId: F.uuid('записи-заявки или записи ушедшего'),
          userId: F.uuid('подавшего заявку или просьбу'),
          requestedAt: F.timestamp('подачи заявки или просьбы'),
          return: v.optional(
            F.boolean('просьба ушедшего вернуться, а не заявка'),
          ),
        }),
      ),
      v.description('Ждущие заявки и просьбы вернуться: давние первыми'),
    ),
  }),
  errors: [StreamErrors.NOT_FOUND],
});
