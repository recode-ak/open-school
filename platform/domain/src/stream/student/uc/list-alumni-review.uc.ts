import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { GroupParticipantPolicy } from '../../group-participant/group-participant.policy';
import { StudentArDef } from '../student.ar';

/**
 * «Пересмотр выпускников»: строка — человек, а не запись.
 * Кому пора, решает `AlumniReviewDqs`; название потока и выбор «что дальше»
 * берутся из последней записи-выпускника, срок школы — `reviewMonths` (его
 * называет подсказка экрана). Право — организатор школы или модератор,
 * как у заявок.
 */
export const ListAlumniReviewUcDef = UseCaseDef.define({
  name: 'listAlumniReview',
  label: 'Пересмотр выпускников',
  description:
    'Выпускники, которым пора решить судьбу в группе студентов школы: последний выпуск и выбор «что дальше», давние первыми.',
  type: 'query',
  visible: true,
  aggregate: StudentArDef,
  callers: ['user'],
  policy: GroupParticipantPolicy.rules.canDecide,
  input: v.object({}),
  output: v.pipe(
    v.object({
      reviewMonths: F.int('Срок пересмотра выпускника, месяцев'),
      alumni: v.pipe(
        v.array(
          v.object({
            userId: F.uuid('выпускника'),
            streamTitle: F.string('Название потока выпуска'),
            lastStudiedAt: F.timestamp('последнего выпуска'),
            nextPreference: F.picklist(
              ['wants_next', 'wants_repeat', 'undecided'],
              'Выбор выпускника «что дальше»',
            ),
          }),
        ),
        v.description('Выпускники на пересмотр: давние первыми'),
      ),
    }),
    v.description('Кого пересмотреть и через сколько месяцев спросим снова'),
  ),
  errors: [],
});
