import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';
import { StudyEndingVo } from '../study-ending.types';

/**
 * У кого учёба кончилась после `since` и сейчас кончена — системное чтение
 * для соседа, до которого не дошло событие `completed` или `abandoned` (окна
 * отзывов). Момент — когда случилось, а не когда записано: у дописанного
 * задним числом его день знает polis. `allowAll`: людям UC закрыт `callers` —
 * кто и когда ушёл, видно не каждому.
 */
export const ListStudyEndingsUcDef = UseCaseDef.define({
  name: 'listStudyEndings',
  label: 'У кого кончилась учёба',
  description:
    'Кому поставили исход или кто ушёл позже названного момента — для соседних модулей; вернувшихся и записавшихся снова здесь нет. Случившееся раньше, но записанное позже, не отдаётся.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ since: F.timestamp('после которого кончилась учёба') }),
  output: v.pipe(
    v.array(StudyEndingVo),
    v.description('Законченная учёба; никто не закончил — пусто'),
  ),
  errors: [],
});
