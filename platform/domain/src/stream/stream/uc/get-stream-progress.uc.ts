import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamProgressVo } from '../../stream-progress.types';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';

/**
 * Список студентов потока одним чтением: поток и его студенты читаются по
 * разу, строки и сводку собирает `StreamProgressDqs`. Публичен, как прогресс
 * студента (`allowAll`); имена — у модуля `user` на экране.
 */
export const GetStreamProgressUcDef = UseCaseDef.define({
  name: 'getStreamProgress',
  label: 'Прогресс студентов потока',
  description:
    'Студенты потока с положением (отстаёт, ждёт итога, на паузе, завершил, ушёл), прогрессом по программе и отставанием, в порядке внимания ментора, и сводка по ним. Список публичен.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['user', 'guest'],
  visible: true,
  policy: allowAll,
  input: v.object({
    streamId: F.uuid('потока'),
  }),
  output: StreamProgressVo,
  errors: [StreamErrors.NOT_FOUND],
});
