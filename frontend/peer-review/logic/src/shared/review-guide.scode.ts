import { type ReviewGuideScreenDef, ReviewRoundsScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import { type ActionSteps, type DataOf, ScreenCode } from 'dmg-ui';

type Screen = typeof ReviewGuideScreenDef;

/** Код справки: чтений и данных нет, текст — в представлении канала. */
export class ReviewGuideScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    hub: { done: () => ReviewRoundsScreenDef.at({ page: 0 }) },
  };

  override async load(): Promise<Result<DataOf<Screen>, DomainError>> {
    return ok({});
  }
}
