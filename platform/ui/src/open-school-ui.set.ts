import { OpenSchoolAppDef } from '@o-scl/domain';
import { UiSetDef } from 'dmg-ui';
import { CoursesUiModuleDef } from './courses/courses.ui-module';
import { HomeUiModuleDef } from './home/home.ui-module';
import { LearningUiModuleDef } from './learning/learning.ui-module';
import { MentoringUiModuleDef } from './mentoring/mentoring.ui-module';
import { OpenSchoolAgentUi } from './open-school-agent-ui';
import { PeerReviewUiModuleDef } from './peer-review/peer-review.ui-module';
import { ProfileUiModuleDef } from './profile/profile.ui-module';
import { QuestionnaireUiModuleDef } from './questionnaire/questionnaire.ui-module';
import { SchoolUiModuleDef } from './school/school.ui-module';
import { StreamsUiModuleDef } from './streams/streams.ui-module';
import { TasksUiModuleDef } from './tasks/tasks.ui-module';

/** Набор UI платформы поверх доменного приложения `open-school` (D-OS-7). */
export const OpenSchoolUiSetDef = UiSetDef.define({
  name: 'openSchoolUi',
  label: 'UI платформы',
  description: 'Набор UI-модулей поверх доменного приложения платформы.',
  app: OpenSchoolAppDef,
  modules: [
    HomeUiModuleDef,
    SchoolUiModuleDef,
    CoursesUiModuleDef,
    StreamsUiModuleDef,
    PeerReviewUiModuleDef,
    LearningUiModuleDef,
    MentoringUiModuleDef,
    QuestionnaireUiModuleDef,
    ProfileUiModuleDef,
    TasksUiModuleDef,
    OpenSchoolAgentUi.module,
  ],
});
