import { OpenSchoolAgentManifest } from '@o-scl/domain';
import { AgentUi } from 'dmg-ui/agent';
import { MyStudyStoryDef } from './learning/my-study/my-study.story';
import { StudyHubScreenDef } from './learning/my-study/study-hub.screen';

/** Разговор с агентом школы: ответ ведёт кнопкой в «Мою учёбу». */
export const OpenSchoolAgentUi = AgentUi.define({
  agent: OpenSchoolAgentManifest,
  places: {
    study: {
      label: 'Моя учёба',
      story: () => MyStudyStoryDef,
      address: () => StudyHubScreenDef.at({}),
    },
  },
});
