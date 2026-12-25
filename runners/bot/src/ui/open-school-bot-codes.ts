import { appClock } from '@o-scl/assembly';
import { coursesCodes } from '@o-scl/fe-courses';
import { homeCodes } from '@o-scl/fe-home';
import { learningCodes } from '@o-scl/fe-learning';
import { mentoringCodes } from '@o-scl/fe-mentoring';
import { peerReviewCodes } from '@o-scl/fe-peer-review';
import { ProfileCodes } from '@o-scl/fe-profile';
import { questionnaireCodes } from '@o-scl/fe-questionnaire';
import { SchoolCodes, type SchoolFacts } from '@o-scl/fe-school';
import { streamsCodes } from '@o-scl/fe-streams';
import { tasksCodes } from '@o-scl/fe-tasks';
import { OpenSchoolAgentUi, OpenSchoolUiSetDef } from '@o-scl/ui';
import type { Clock } from 'dmg-core/app';
import { AppCodeLoaders, type CodeLoaders } from 'dmg-ui';
import { agentCodes } from 'dmg-ui/agent';
import { OpenSchoolBotUiAppDef } from './open-school-bot.ui-app';

/** Сведения школы для сборки кода: экранам школы и профиля (зона — «Часовой пояс»). */
type BotSchoolFacts = SchoolFacts & { readonly timeZone: string };

/** Сборки кода UI платформы из реестров модулей над сведениями школы (UI-06). */
export class OpenSchoolBotCodes {
  private constructor() {}

  /** Приложение `openSchoolBot` — исполнитель беседы; `now` — часы приложения. */
  static of(facts: BotSchoolFacts, now: Clock): AppCodeLoaders {
    return AppCodeLoaders.of(
      OpenSchoolBotUiAppDef,
      OpenSchoolBotCodes.modules(facts, now),
    );
  }

  /** Набор целиком — превью и примеры CH-01. */
  static ofSet(facts: BotSchoolFacts, now: Clock = appClock): AppCodeLoaders {
    return AppCodeLoaders.ofSet(
      OpenSchoolUiSetDef,
      OpenSchoolBotCodes.modules(facts, now),
    );
  }

  private static modules(
    facts: BotSchoolFacts,
    now: Clock,
  ): readonly CodeLoaders[] {
    return [
      homeCodes(),
      SchoolCodes.of(facts),
      coursesCodes({ communityUrl: facts.communityGroup.url }),
      streamsCodes({
        communityUrl: facts.communityGroup.url,
        schoolTimeZone: facts.timeZone,
        now,
      }),
      learningCodes(),
      mentoringCodes(),
      peerReviewCodes(),
      questionnaireCodes(),
      ProfileCodes.of({
        communityUrl: facts.communityGroup.url,
        schoolName: facts.name,
        schoolTimeZone: facts.timeZone,
      }),
      // «Сколько ждёт» — по часам приложения, которые двигает dev `/clock`.
      tasksCodes({ now }),
      agentCodes(OpenSchoolAgentUi),
    ];
  }
}
