import { MemberModuleDef } from '@o-scl/domain/member';
import type { Identified } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
// gen:defs:imports

/** Резолвер модуля: зависимости фреймворка (`ModuleDeps`) + репозитории. */
export type MemberDeps = ModuleDeps & {
  // gen:deps
};

/** Карта «Def → класс» модуля member (API-05). */
export const memberMap = {
  useCases: {
    // gen:defs:useCases
  },
  reactions: {
    // gen:defs:reactions
  },
  jobs: {
    // gen:defs:jobs
  },
} satisfies ModuleMap<typeof MemberModuleDef, MemberDeps, Identified>;

/** Модуль member с зависимостями — для сборки приложения. */
export function createMemberModule(deps: MemberDeps) {
  return new ModuleFromDef<typeof MemberModuleDef, MemberDeps, Identified>(
    MemberModuleDef,
    memberMap,
    deps,
  );
}
