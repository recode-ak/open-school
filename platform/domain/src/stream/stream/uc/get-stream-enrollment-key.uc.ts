import { F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';
import { StreamPolicy } from '../stream.policy';
import { StreamState } from '../stream.state';

const { entries } = StreamState;

/**
 * Кодовое слово потока: читает только право правки — ментор потока,
 * организатор школы, модератор. `getStream` слово не отдаёт никому;
 * здесь — единственное место чтения. Выход без метки: слово видит и агент,
 * когда спросил тот, кто вправе править; лог чтений ответов не пишет. Данные для выхода строит
 * `StreamAr.enrollmentKeyView` (DOM-04).
 */
export const GetStreamEnrollmentKeyUcDef = UseCaseDef.define({
  name: 'getStreamEnrollmentKey',
  label: 'Кодовое слово потока',
  description:
    'Кодовое слово для зачисления в поток; читается тем, кто вправе править поток.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canEdit,
  input: v.object({ streamId: entries.uuid }),
  output: v.object({
    enrollmentKey: v.optional(
      F.string('Кодовое слово для зачисления; нет — свободная запись'),
    ),
  }),
  errors: [StreamErrors.NOT_FOUND],
});

/** Кодовое слово потока наружу. */
export type StreamEnrollmentKey = OutputOf<typeof GetStreamEnrollmentKeyUcDef>;
