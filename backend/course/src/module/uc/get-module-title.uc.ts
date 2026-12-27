import type { ModuleAr } from '@o-scl/domain/course';
import {
  type CourseModuleDef,
  GetModuleTitleUcDef,
  ModuleErrors,
} from '@o-scl/domain/course/contract';
import { err, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { CourseModuleDeps } from '../../course.module';

type Input = ParsedInputOf<typeof GetModuleTitleUcDef>;
type Loaded = { readonly module: ModuleAr };

/** Название модуля для других модулей — в любом статусе, без содержимого. */
export class GetModuleTitleUc extends UseCaseFromDef<
  typeof GetModuleTitleUcDef,
  CourseModuleDeps,
  Loaded
> {
  constructor(deps: CourseModuleDeps, module: typeof CourseModuleDef) {
    super(GetModuleTitleUcDef, deps, module);
  }

  protected async load({ moduleId }: Input) {
    const module = await this.resolve.modules.findById(moduleId);
    if (!module) return err(ModuleErrors.NOT_FOUND.make({ moduleId }));
    return ok({ module });
  }

  protected async execute(_: Input, { module }: Loaded) {
    return ok({ title: module.view().title });
  }
}
