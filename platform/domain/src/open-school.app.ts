import { AppDef } from 'dmg-core';
import { AgentModuleDef } from 'dmg-core/agent';
import { CourseModuleDef } from './course/contract';
import { DossierModuleDef } from './dossier/contract';
import { MemberModuleDef } from './member/contract';
import { PeerReviewModuleDef } from './peer-review/contract';
import { PolisModuleDef } from './polis/contract';
import { IdleProcessDef } from './processes/idle.process';
import { MentorStreamProcessDef } from './processes/mentor-stream.process';
import { ReviewProcessDef } from './processes/review.process';
import { StudentPathProcessDef } from './processes/student-path.process';
import { SurveyProcessDef } from './processes/survey.process';
import { ProjectsModuleDef } from './projects/contract';
import { QuestionnaireModuleDef } from './questionnaire/contract';
import { QuestionnairesModuleDef } from './questionnaires/contract';
import { ReportsModuleDef } from './reports/contract';
import { StreamModuleDef } from './stream/contract';
import { TaskModuleDef } from './task/contract';
import { UserModuleDef } from './user/contract';
import { WishModuleDef } from './wish/contract';
// gen:imports

/** Манифест приложения: полный состав модулей (MAN-15) и процессы (D-168 `dmg-core`). */
export const OpenSchoolAppDef = AppDef.define({
  name: 'open-school',
  label: 'Платформа школ Open School',
  description:
    'Обучение в потоках по курсам: пользователи, учебный контент, анкеты, желания пройти курс, взаимные проверки и досье студента.',
  scale: 'school',
  modules: [
    UserModuleDef,
    MemberModuleDef,
    CourseModuleDef,
    QuestionnaireModuleDef,
    StreamModuleDef,
    WishModuleDef,
    PeerReviewModuleDef,
    DossierModuleDef,
    TaskModuleDef,
    PolisModuleDef,
    ProjectsModuleDef,
    ReportsModuleDef,
    QuestionnairesModuleDef,
    AgentModuleDef,
    // gen:modules
  ],
  processes: [
    StudentPathProcessDef,
    MentorStreamProcessDef,
    SurveyProcessDef,
    IdleProcessDef,
    ReviewProcessDef,
  ],
});
