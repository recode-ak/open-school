import { CountedNoun } from '@o-scl/fe-app';
import { CatalogTitle } from '@o-scl/fe-courses';
import type {
  LessonRowData,
  ModuleRowData,
  ProjectRowData,
  StageRowData,
  StepRowData,
} from '@o-scl/ui';
import type { TextBuilder } from 'dmg-ui/chat-ui';
import { CATALOG_WORDS } from './catalog-words';

/** Значок статуса шага: черновик и архив — отметка, опубликованный без значка. */
const STEP_MARKS: Readonly<Record<StepRowData['status'], string | undefined>> =
  { draft: '🚧', published: undefined, archived: '🗄' };

/**
 * Список детей уровня текстом: подзаголовок жирным и строки
 * «{n}. {название} ({N} модулей)»; у шага урока вместо числа — значок
 * статуса. Названия очищены так же, как подписи кнопок перехода.
 */
export class ChildRows {
  private constructor(
    private readonly subtitle: string,
    private readonly lines: readonly string[],
  ) {}

  /** Этапы курса: число модулей этапа. */
  static stages(rows: readonly StageRowData[]): ChildRows {
    return new ChildRows(
      'Этапы курса',
      rows.map((row) =>
        ChildRows.line(
          row.number,
          row.title,
          CountedNoun.MODULES.text(row.childCount),
        ),
      ),
    );
  }

  /**
   * Модули: число проектов и номер в программе — скрытый модуль оставляет
   * пропуск в нумерации; подзаголовок — «Модули курса» или «Модули этапа».
   */
  static modules(subtitle: string, rows: readonly ModuleRowData[]): ChildRows {
    return new ChildRows(
      subtitle,
      rows.map((row) =>
        ChildRows.line(
          row.number,
          row.title,
          CountedNoun.PROJECTS.text(row.childCount),
        ),
      ),
    );
  }

  /** Проекты модуля: число уроков. */
  static projects(rows: readonly ProjectRowData[]): ChildRows {
    return new ChildRows(
      CATALOG_WORDS.projectsHeading,
      rows.map((row) =>
        ChildRows.line(
          row.number,
          row.title,
          CountedNoun.LESSONS.text(row.childCount),
        ),
      ),
    );
  }

  /** Уроки проекта: число шагов. */
  static lessons(rows: readonly LessonRowData[]): ChildRows {
    return new ChildRows(
      CATALOG_WORDS.lessonsHeading,
      rows.map((row) =>
        ChildRows.line(
          row.number,
          row.title,
          CountedNoun.STEPS.text(row.childCount),
        ),
      ),
    );
  }

  /** Шаги урока: только заголовки, детей у шага нет. */
  static steps(rows: readonly StepRowData[]): ChildRows {
    return new ChildRows(
      'Шаги урока',
      rows.map((row, index) =>
        ChildRows.line(index + 1, row.title, undefined, STEP_MARKS[row.status]),
      ),
    );
  }

  /** Записывает подзаголовок и строки в текст. */
  write(text: TextBuilder): TextBuilder {
    text.paragraph().bold(`${this.subtitle}:`);
    for (const line of this.lines) {
      text.line().text(line);
    }
    return text;
  }

  /**
   * Строка списка: «{номер}. {название} ({N} детей)». Номер — поле строки
   * (тот же, что в подписи кнопки), у шага — порядок списка; значок статуса не дублирует такой же значок,
   * который контент поставил в само название.
   */
  private static line(
    number: number,
    title: string,
    meta: string | undefined,
    mark: string | undefined = undefined,
  ): string {
    const clean = CatalogTitle.clean(title);
    const markText =
      mark === undefined || clean.startsWith(mark) ? '' : `${mark} `;
    const metaText = meta === undefined ? '' : ` (${meta})`;
    return `${number}. ${markText}${clean}${metaText}`;
  }
}
