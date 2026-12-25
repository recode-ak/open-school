import { AboutAgentScreenDef, OpenSchoolAgentUi } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import { type ActionSteps, type DataOf, ScreenCode } from 'dmg-ui';

type About = typeof AboutAgentScreenDef;

/** Код экрана «Как работает агент»: читать нечего, рассказ постоянный. */
export class AboutAgentScreenCode extends ScreenCode<About> {
  override readonly actions: Partial<ActionSteps<About>> = {
    ask: { done: () => OpenSchoolAgentUi.screen.at({ fresh: true }) },
    mainMenu: { done: () => AboutAgentScreenDef.exits.mainMenu.with() },
  };

  override async load(): Promise<Result<DataOf<About>, DomainError>> {
    return ok({});
  }
}
