import type { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';

/** Сказанное одним человеком о другом — запись `listPersonAnswers`. */
export type PersonAnswer = OutputOf<
  typeof ListPersonAnswersUcDef
>['items'][number];
