import { CourseCardScreenDef, NOT_NOW_TEXTS } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { ChildRows } from '../shared/child-rows';
import { CoursesCrumbs } from '../shared/courses-crumbs';

/**
 * Карточка курса в беседе: крошки и этапы курса или модули программы по
 * числу этапов; курса нет — пустой каталог. Листание, желание и меню —
 * варианты вида, «Назад» даёт беседа (D-UI-108).
 */
export const CourseCardView = ScreenPresenter.of(CourseCardScreenDef, {
  caught: NOT_NOW_TEXTS,
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(CourseCardScreenDef.label);
    const course = data.course;
    if (course === undefined) {
      return kit.message(
        new TextBuilder()
          .text('📖 ')
          .bold('Курсы')
          .text(' · Пока нет доступных курсов.')
          .build(),
      );
    }
    const singleStage = course.stageTitle;
    const crumbs =
      singleStage === undefined
        ? CoursesCrumbs.of({
            level: 'course',
            title: course.title,
            position: course.position,
          })
        : CoursesCrumbs.of(
            {
              level: 'stage',
              title: singleStage,
              position: { index: 0, total: 1 },
            },
            [
              {
                level: 'course',
                title: course.title,
                position: course.position,
              },
            ],
          );
    const rows =
      course.stageRows.length > 0
        ? ChildRows.stages(course.stageRows)
        : ChildRows.modules(
            singleStage === undefined ? 'Модули курса' : 'Модули этапа',
            course.moduleRows,
          );
    return kit.message(
      rows.write(crumbs.write(new TextBuilder())).build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
