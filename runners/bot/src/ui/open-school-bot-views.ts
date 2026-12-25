import { coursesChatViews } from '@o-scl/fe-courses-chat';
import { homeChatViews } from '@o-scl/fe-home-chat';
import { learningChatViews } from '@o-scl/fe-learning-chat';
import { mentoringChatViews } from '@o-scl/fe-mentoring-chat';
import { peerReviewChatViews } from '@o-scl/fe-peer-review-chat';
import { profileChatViews } from '@o-scl/fe-profile-chat';
import { questionnaireChatViews } from '@o-scl/fe-questionnaire-chat';
import { schoolChatViews } from '@o-scl/fe-school-chat';
import { streamsChatViews } from '@o-scl/fe-streams-chat';
import { tasksChatViews } from '@o-scl/fe-tasks-chat';
import { OpenSchoolAgentUi, OpenSchoolUiSetDef } from '@o-scl/ui';
import { agentChatViews } from 'dmg-ui/agent';
import { AppChatViews } from 'dmg-ui/chat-ui';
import { OpenSchoolBotUiAppDef } from './open-school-bot.ui-app';

/** Сборки представлений UI платформы в беседе из реестров модулей (UI-06). */
export class OpenSchoolBotViews {
  private constructor() {}

  /** Приложение `openSchoolBot` — исполнитель беседы. */
  static of(): AppChatViews {
    return AppChatViews.of(OpenSchoolBotUiAppDef, [
      homeChatViews,
      schoolChatViews,
      coursesChatViews,
      peerReviewChatViews,
      streamsChatViews,
      learningChatViews,
      mentoringChatViews,
      questionnaireChatViews,
      profileChatViews,
      tasksChatViews,
      agentChatViews(OpenSchoolAgentUi),
    ]);
  }

  /** Набор целиком — превью и примеры CH-01. */
  static ofSet(): AppChatViews {
    return AppChatViews.ofSet(OpenSchoolUiSetDef, [
      homeChatViews,
      schoolChatViews,
      coursesChatViews,
      peerReviewChatViews,
      streamsChatViews,
      learningChatViews,
      mentoringChatViews,
      questionnaireChatViews,
      profileChatViews,
      tasksChatViews,
      agentChatViews(OpenSchoolAgentUi),
    ]);
  }
}
