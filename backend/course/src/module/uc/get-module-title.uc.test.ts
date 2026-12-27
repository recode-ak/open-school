import { expect, it } from 'bun:test';
import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { SystemCaller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import {
  MODULE,
  makeContentEnv,
  moduleState,
  REQ,
} from '../../content-uc.fixture';
import { GetModuleTitleUc } from './get-module-title.uc';

it('название модуля в любом статусе; модуля нет — MODULE_NOT_FOUND', async () => {
  const env = makeContentEnv();
  const title = () =>
    new GetModuleTitleUc(env.deps, CourseModuleDef).handle(
      { moduleId: MODULE },
      new SystemCaller({
        kind: 'job',
        module: 'stream',
        name: 'syncStreamPolises',
      }),
      REQ,
    );
  expectErr(await title(), 'MODULE_NOT_FOUND');
  env.modules.seed(moduleState('draft', { title: 'Алгоритмика: ядро' }));
  expect(expectOk(await title())).toEqual({ title: 'Алгоритмика: ядро' });
});
