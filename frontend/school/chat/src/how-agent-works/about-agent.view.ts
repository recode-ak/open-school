import { ABOUT_AGENT_TEXT, AboutAgentScreenDef } from '@o-scl/ui';
import { ScreenPresenter } from 'dmg-ui/chat-ui';

/** «Как работает агент» в беседе: что агент читает, куда уходит вопрос, предел дня. */
export const AboutAgentView = ScreenPresenter.of(AboutAgentScreenDef, {
  render: (_view, kit) => kit.message(ABOUT_AGENT_TEXT),
});
