import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { OpenSchoolAgentUi } from '../../open-school-agent-ui';
import { AboutAgentScreenDef } from './about-agent.screen';

/**
 * Сторис «Как работает агент»: один экран; вход — место, которое называет ответ агента.
 * Дальше человек спрашивает — связь `leads`; исход — главное меню.
 */
export const HowAgentWorksStoryDef = StoryDef.define({
  name: 'howAgentWorks',
  label: 'Как работает агент',
  description:
    'Человек читает, кто отвечает на вопросы, что он видит и куда уходит вопрос.',
  hint: 'Кто отвечает и куда уходят вопросы',
  callers: ['user'],
  goal: 'чтобы решить, спрашивать ли агента и верить ли ответу',
  start: AboutAgentScreenDef,
  screens: [AboutAgentScreenDef],
  outcomes: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Человек открывает главное меню.',
      exits: [AboutAgentScreenDef.exits.mainMenu],
      after: 'home',
    },
  },
  leads: (): readonly AnyStoryDef[] => [OpenSchoolAgentUi.story],
});
