import {
  AboutAgentScreenDef,
  SchoolCommunityScreenDef,
  SchoolHubScreenDef,
  SchoolInfoScreenDef,
  SchoolReviewsScreenDef,
  SchoolUiModuleDef,
} from '@o-scl/ui';
import { CodeLoader, CodeLoaders } from 'dmg-ui';
import type { SchoolFacts } from './school-facts.types';

/**
 * Реестр кода UI-модуля `school`: код экранов грузится лениво (`import()`) и
 * получает сведения о школе при сборке.
 */
export class SchoolCodes {
  private constructor() {}

  /** Загрузчики кода всех экранов модуля над сведениями `facts`. */
  static of(facts: SchoolFacts): CodeLoaders {
    return CodeLoaders.of(SchoolUiModuleDef, [
      CodeLoader.screen(
        SchoolHubScreenDef,
        async () =>
          new (
            await import('./explore-school/school-hub.scode')
          ).SchoolHubScreenCode(facts),
      ),
      CodeLoader.screen(
        SchoolInfoScreenDef,
        async () =>
          new (
            await import('./explore-school/school-info.scode')
          ).SchoolInfoScreenCode(facts),
      ),
      CodeLoader.screen(
        SchoolCommunityScreenDef,
        async () =>
          new (
            await import('./explore-school/school-community.scode')
          ).SchoolCommunityScreenCode(facts),
      ),
      CodeLoader.screen(
        SchoolReviewsScreenDef,
        async () =>
          new (
            await import('./explore-school/school-reviews.scode')
          ).SchoolReviewsScreenCode(facts),
      ),
      CodeLoader.screen(
        AboutAgentScreenDef,
        async () =>
          new (
            await import('./how-agent-works/about-agent.scode')
          ).AboutAgentScreenCode(),
      ),
    ]);
  }
}
