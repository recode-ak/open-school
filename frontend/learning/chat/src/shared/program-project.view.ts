import { CATALOG_WORDS } from '@o-scl/fe-courses-chat/public';
import { ProgramProjectScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { ProgramCrumbs } from './program-crumbs';
import { ProgramMarks } from './program-marks';

/**
 * Карточка проекта программы в беседе (D-UI-108): крошки до проекта и уроки
 * проекта строками — состояние дерева прогресса и пройденные шаги. Проекта
 * нет в снимке потока или он закрыт — отметка вместо карточки, «Назад» даёт
 * беседа.
 */
export const ProgramProjectView = ScreenPresenter.of(ProgramProjectScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(ProgramProjectScreenDef.label);
    const project = data.project;
    if (project === undefined) {
      return kit.message(CATALOG_WORDS.projectMissing);
    }
    const text = ProgramMarks.write(
      ProgramCrumbs.of(
        {
          level: 'project',
          title: project.title,
          position: project.place.position,
        },
        project.crumbs,
      ).write(new TextBuilder()),
      CATALOG_WORDS.lessonsHeading,
      project.lessons.map((row, index) => ProgramMarks.row(index + 1, row)),
    );
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
