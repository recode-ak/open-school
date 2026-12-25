import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { MyStudyStoryDef } from '../my-study/my-study.story';
import { StepDoneScreenDef } from '../shared/step-done.screen';
import { StudyStepScreenDef } from '../shared/study-step.screen';
// gen:imports

/**
 * Возврат к учёбе с текущего шага: студент, у которого учёба стоит, входит
 * сразу в шаг занятия — вариантом «▶️ К учёбе» задачи «Учёба стоит» в «Моих
 * задачах» (вклад `studyStalledTask`) или ссылкой «▶️ К учёбе» уведомлений
 * («👤 Ментор знает…» и др.).
 * Экраны шага и итога шага — общие с «Моей учёбой»; «Моя учёба» (хаб) —
 * связь `leads`: туда ведут выход из шага и итог.
 */
export const ResumeStudyStoryDef = StoryDef.define({
  name: 'resumeStudy',
  label: 'К учёбе',
  description:
    'Студент возвращается к учёбе с текущего шага: шаг занятия с «▶️ Начать занятие», отметка шага и итог урока, проекта или программы — как в «Моей учёбе».',
  hint: 'Вернись к учёбе с того шага, где остановился',
  callers: ['user'],
  goal: 'чтобы продолжить учёбу с того места, где остановился',
  start: StudyStepScreenDef,
  screens: [
    StudyStepScreenDef,
    StepDoneScreenDef,
    // gen:screens
  ],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [MyStudyStoryDef],
});
