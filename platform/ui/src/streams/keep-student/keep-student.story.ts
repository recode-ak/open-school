import { StoryDef } from 'dmg-ui';
import { KeepTermScreenDef } from './keep-term.screen';
// gen:imports

/**
 * «Оставить» студента, который не занимается: ментор открывает экран срока
 * вариантом «🤝 Оставить» дела «не занимается» в «Моих задачах» (вклад
 * `studentIdleTask`) — другого входа нет. Один экран; решение закрывает
 * сторис возвратом к «Моим задачам» с заметкой итога, «Назад» беседы — к
 * карточке без решения.
 */
export const KeepStudentStoryDef = StoryDef.define({
  name: 'keepStudent',
  label: 'Оставить студента',
  description:
    'Ментор потока оставляет студента, который не занимается: выбирает, когда напомнить, если учёба так и будет стоять, — или не напоминать до нового простоя.',
  hint: 'Оставь студента в потоке и выбери, когда напомнить',
  callers: ['user'],
  goal: 'чтобы не терять студента, который пока не занимается, и вспомнить о нём в выбранный срок',
  start: KeepTermScreenDef,
  screens: [
    KeepTermScreenDef,
    // gen:screens
  ],
  outcomes: {
    kept: {
      label: 'Студент оставлен',
      description:
        'Ментор оставил студента — со сроком напоминания или без: возврат к «Моим задачам» с заметкой итога.',
      exits: [
        KeepTermScreenDef.exits.keptUntil,
        KeepTermScreenDef.exits.keptQuiet,
      ],
    },
  },
});
