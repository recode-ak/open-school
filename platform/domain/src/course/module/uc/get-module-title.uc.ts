import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ModuleArDef } from '../module.ar';
import { ModuleErrors } from '../module.errors';
import { ModuleState } from '../module.state';

/**
 * Название модуля — для других модулей: поток называет им свой полис.
 *
 * `allowAll`: поток заводят и по неопубликованному модулю, а имя полиса видно
 * всем, — название здесь не закрыто; содержимого модуля в ответе нет.
 */
export const GetModuleTitleUcDef = UseCaseDef.define({
  name: 'getModuleTitle',
  label: 'Название модуля',
  description: 'Название модуля в любом статусе — для других модулей.',
  type: 'query',
  aggregate: ModuleArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ moduleId: F.uuid('модуля') }),
  output: v.object({ title: ModuleState.entries.title }),
  errors: [ModuleErrors.NOT_FOUND],
});
