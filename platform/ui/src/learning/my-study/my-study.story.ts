import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { SetStudentOutcomeStoryDef } from '../../mentoring/set-student-outcome/set-student-outcome.story';
import { ViewStudentHistoryStoryDef } from '../../mentoring/view-student-history/view-student-history.story';
import { WriteRoundReviewsStoryDef } from '../../peer-review/write-round-reviews/write-round-reviews.story';
import { BrowseStreamsStoryDef } from '../../streams/browse-streams/browse-streams.story';
import { ViewStreamStoryDef } from '../../streams/view-stream/view-stream.story';
import { ProgramLessonScreenDef } from '../shared/program-lesson.screen';
import { ProgramProjectScreenDef } from '../shared/program-project.screen';
import { ProgramStepScreenDef } from '../shared/program-step.screen';
import { StepDoneScreenDef } from '../shared/step-done.screen';
import { StreamProgramScreenDef } from '../shared/stream-program.screen';
import { StudyProgressScreenDef } from '../shared/study-progress.screen';
import { StudyStepScreenDef } from '../shared/study-step.screen';
import { TakePauseStoryDef } from '../take-pause/take-pause.story';
import { ViewStudentProgressStoryDef } from '../view-student-progress/view-student-progress.story';
import { StudyHubScreenDef } from './study-hub.screen';
// gen:imports

/**
 * Учёба студента: хаб «Моя учёба» с записью, списком записей и «записей нет»,
 * занятие — шаг занятия (`studyStep`) и итог «шаг завершён» — и общая
 * программа модуля для чтения: экраны программы те же, что у `viewProgram`,
 * шаг занятия и итог шага — те же, что у `resumeStudy` (UI-35, экраны — в
 * `shared/`). Вход — хаб; «↩️ Главное меню» — исход `mainMenu`; в каталог, к
 * карточке потока и к отзывам («✍️ Написать отзывы») — связь `leads`.
 */
export const MyStudyStoryDef = StoryDef.define({
  name: 'myStudy',
  label: 'Моя учёба',
  description:
    'Человек открывает свою учёбу: поток, где учится, состояние записи и прогресс модуля, список прошлых записей или «записей нет». Отсюда — занятие на текущем шаге (шаг занятия: отметка шагов и итог урока, проекта, программы), программа модуля для чтения, карточка потока и каталог потоков.',
  hint: 'Открой свою учёбу',
  callers: ['user'],
  goal: 'чтобы увидеть свою запись, её состояние и продолжить учёбу с текущего шага',
  start: StudyHubScreenDef,
  screens: [
    StudyHubScreenDef,
    StreamProgramScreenDef,
    ProgramProjectScreenDef,
    ProgramLessonScreenDef,
    ProgramStepScreenDef,
    StepDoneScreenDef,
    StudyProgressScreenDef,
    StudyStepScreenDef,
    // gen:screens
  ],
  outcomes: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Человек открывает главное меню из хаба учёбы.',
      exits: [
        StudyHubScreenDef.exits.mainMenu,
        StudyProgressScreenDef.exits.mainMenu,
      ],
      after: 'home',
    },
  },
  leads: (): readonly AnyStoryDef[] => [
    ViewStreamStoryDef,
    BrowseStreamsStoryDef,
    ViewStudentProgressStoryDef,
    SetStudentOutcomeStoryDef,
    ViewStudentHistoryStoryDef,
    WriteRoundReviewsStoryDef,
    TakePauseStoryDef,
  ],
});
