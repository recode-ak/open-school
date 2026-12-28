import { F } from 'dmg-core';
import * as v from 'valibot';
import { AbandonDetailsVo, MODULE_OUTCOMES } from './student.state';

const REF = {
  studentId: F.uuid('записи студента'),
  userId: F.uuid('пользователя'),
  streamId: F.uuid('потока'),
};

/**
 * Чем кончилась учёба в потоке: поля — тех же имён, что у событий `completed`
 * и `abandoned`, чтобы пропустивший событие решал по чтению тем же кодом.
 */
export const StudyEndingVo = v.pipe(
  v.variant('kind', [
    v.object({
      kind: v.pipe(v.literal('completed'), v.description('Поставлен исход')),
      ...REF,
      outcome: F.picklist(MODULE_OUTCOMES, 'исхода модуля'),
    }),
    v.object({
      kind: v.pipe(v.literal('abandoned'), v.description('Ушёл с учёбы')),
      ...REF,
      who: AbandonDetailsVo.entries.who,
    }),
  ]),
  v.description('Чем кончилась учёба: исход или уход'),
);
export type StudyEnding = v.InferOutput<typeof StudyEndingVo>;
