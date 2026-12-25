import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { OpenSchoolAgentUi } from '../../open-school-agent-ui';
import { AboutAgentScreenDef } from './about-agent.screen';

/**
 * Сторис «Как работает агент»: один экран; входы — хаб школы и место агента.
 * Дальше человек спрашивает — связь `leads`; своих исходов нет.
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
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [OpenSchoolAgentUi.story],
});
