import { ProjectCardScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { CATALOG_WORDS } from '../shared/catalog-words';
import { ChildRows } from '../shared/child-rows';
import { CoursesCrumbs } from '../shared/courses-crumbs';

/**
 * Карточка проекта в беседе: крошки с модулем и уроки проекта. Проекта нет
 * в снимке модуля — отметка вместо карточки, «Назад» даёт беседа
 * (D-UI-108).
 */
export const ProjectCardView = ScreenPresenter.of(ProjectCardScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(ProjectCardScreenDef.label);
    const project = data.project;
    if (project === undefined) {
      return kit.message(CATALOG_WORDS.projectMissing);
    }
    const text = ChildRows.lessons(project.lessons).write(
      CoursesCrumbs.of(
        {
          level: 'project',
          title: project.title,
          position: project.position,
        },
        project.crumbs,
      ).write(new TextBuilder()),
    );
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
