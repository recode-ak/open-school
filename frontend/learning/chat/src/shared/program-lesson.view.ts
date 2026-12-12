import { CATALOG_WORDS } from '@o-scl/fe-courses-chat/public';
import { ProgramLessonScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { ProgramCrumbs } from './program-crumbs';
import { ProgramMarks } from './program-marks';

/**
 * Карточка урока программы в беседе (D-UI-108): крошки до урока и шаги урока
 * строками — у студента со значком статуса, у гостя «Шаг N» без номера списка
 * (заголовков в данных нет). В шаг ведут кнопки доступных шагов (`row`
 * действия), «Назад» даёт беседа.
 */
export const ProgramLessonView = ScreenPresenter.of(ProgramLessonScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(ProgramLessonScreenDef.label);
    const lesson = data.lesson;
    if (lesson === undefined) {
      return kit.message(CATALOG_WORDS.lessonMissing);
    }
    const text = ProgramMarks.write(
      ProgramCrumbs.of(
        {
          level: 'lesson',
          title: lesson.title,
          position: lesson.place.position,
        },
        lesson.crumbs,
      ).write(new TextBuilder()),
      'Шаги урока',
      lesson.steps.map((row, index) =>
        row.title === undefined
          ? `Шаг ${index + 1}`
          : ProgramMarks.row(index + 1, { ...row, title: row.title }),
      ),
    );
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
