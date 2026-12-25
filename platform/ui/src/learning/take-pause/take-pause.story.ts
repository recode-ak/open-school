import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { MyStudyStoryDef } from '../my-study/my-study.story';
import { StudyHubScreenDef } from '../my-study/study-hub.screen';
import { ResumeStudyStoryDef } from '../resume-study/resume-study.story';
import { PauseTermScreenDef } from './pause-term.screen';
// gen:imports

/**
 * Пауза в учёбе: студент берёт паузу или продлевает идущую или кончившуюся
 * сегодня на одном экране срока — вход «⏸ Пауза» и «⏸ Продлить паузу» хаба
 * «Моя учёба», задачи «Учёба стоит» обоих видов и ссылки «⏸ Пауза» уведомлений
 * `lapseWarning` и `studentKept`. Итог — хаб
 * записи потока с заметкой (выход по данным, D-UI-193); паузы не осталось —
 * «▶️ К учёбе» (шаг занятия, `resumeStudy`) или «🚪 Покинуть учёбу».
 */
export const TakePauseStoryDef = StoryDef.define({
  name: 'takePause',
  label: 'Пауза в учёбе',
  description:
    'Студент говорит, что какое-то время учиться не сможет: берёт паузу на неделю, две недели, остаток или свой срок — или продлевает идущую или кончившуюся сегодня. Пока пауза идёт, о простое не пишут; занятие кончает паузу.',
  hint: 'Возьми паузу в учёбе, пока не до неё',
  callers: ['user'],
  goal: 'чтобы школа не писала о простое, пока учиться не получается',
  start: PauseTermScreenDef,
  screens: [
    PauseTermScreenDef,
    // gen:screens
  ],
  outcomes: {
    paused: {
      label: 'Пауза взята',
      description:
        'Студент взял, продлил паузу или вернул прежний конец («как было»): хаб записи потока с заметкой о дне конца паузы; ментору сообщат — «Ментор получит сообщение.»; было предупреждение — ещё строка с датами цепочки после паузы.',
      exits: [
        PauseTermScreenDef.exits.taken,
        PauseTermScreenDef.exits.takenWarned,
        PauseTermScreenDef.exits.extended,
        PauseTermScreenDef.exits.extendedWarned,
        PauseTermScreenDef.exits.again,
        PauseTermScreenDef.exits.againWarned,
        PauseTermScreenDef.exits.takenTold,
        PauseTermScreenDef.exits.takenWarnedTold,
        PauseTermScreenDef.exits.extendedTold,
        PauseTermScreenDef.exits.extendedWarnedTold,
      ],
      after: StudyHubScreenDef.atExit({ streamId: 'streamId' }),
    },
    left: {
      label: 'Учёба покинута',
      description:
        'Паузы не осталось, и студент покинул учёбу: хаб записи потока с заметкой итога.',
      exits: [PauseTermScreenDef.exits.left],
      after: StudyHubScreenDef.atExit({ streamId: 'streamId' }),
    },
  },
  leads: (): readonly AnyStoryDef[] => [MyStudyStoryDef, ResumeStudyStoryDef],
});
