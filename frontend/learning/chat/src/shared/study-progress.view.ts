import { ProgressBar, StudyStatusLines } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { StudyProgressScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { PACE_WORDS } from './pace-words';

/**
 * Подпись категории времени по её прозвищу: диапазон минут на шаг. Прозвища —
 * словарь домена (`TimeCategory.name`), его экран не переводит.
 */
const CATEGORY_DESCS: Readonly<Record<string, string>> = {
  Бегун: '< 1 мин.',
  Спринтер: '< 5 мин.',
  Вдумчивый: '< 15 мин.',
  Исследователь: '> 15 мин.',
};

/**
 * Строка полосы с процентом: «**📊 Пройдено шагов:** [██░░] 1/5 | 20%» — подпись
 * жирным. Свободная функция — локальная форма строки полосы, состояния нет.
 */
const bar = (
  text: TextBuilder,
  caption: string,
  completed: number,
  total: number,
): TextBuilder => {
  const progress = ProgressBar.of(completed, total);
  return text
    .bold(`📊 ${caption}:`)
    .text(` ${progress.text} | ${progress.percent}%`);
};

/**
 * Заголовок по аудитории: студенту — «Мой прогресс» с названием потока,
 * остальным — «Прогресс» с именем студента (нет имени — «студента») и потоком.
 */
const heading = (
  audience: DataOf<typeof StudyProgressScreenDef>['audience'],
  title: string,
  name: string | undefined,
): string =>
  audience === 'student'
    ? `📊 Мой прогресс — ${title}`
    : `📊 Прогресс${name === undefined ? ' студента' : ` — ${name}`} (${title})`;

/**
 * Общий прогресс студента в беседе (паритет с S06): заголовок по аудитории,
 * строки состояния и последнего занятия, прогресс по модулю, по текущему
 * проекту (пока программа не пройдена), темп и усидчивость, категории с
 * подписями-диапазонами, дата записи по зоне места и дни в обучении —
 * готовое число домена (по дням школы). Раскладка от аудитории не зависит.
 * Что и кому показывать, решает код экрана
 * (`study-progress.scode.ts`).
 */
export const StudyProgressView = ScreenPresenter.of(StudyProgressScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(StudyProgressScreenDef.label);
    const progress = data.progress;
    const zone = LocalZone.of(context.timeZone);
    const text = new TextBuilder().bold(
      heading(data.audience, progress.title, data.student.name),
    );
    const status = StudyStatusLines.of(
      data.student.state,
      data.status,
      data.lastActivity,
      data.student.signs,
    );
    for (const line of status) text.line().text(line);
    text
      .paragraph()
      .bold('Прогресс по модулю:')
      .line()
      .bold('📁 Проекты модуля:')
      .text(
        ` ${progress.projects.completed} из ${progress.projects.total} пройдено`,
      )
      .line();
    bar(
      text,
      'Пройдено шагов',
      progress.module.completed,
      progress.module.total,
    );
    const project = progress.currentProject;
    if (project !== undefined) {
      text
        .paragraph()
        .bold('Прогресс по проекту:')
        .line()
        .bold('📁 Проект:')
        .text(` «${project.title}»`);
      if (progress.currentLesson !== undefined) {
        text.line().bold('📝 Урок:').text(` «${progress.currentLesson.title}»`);
      }
      bar(text.line(), 'Пройдено шагов', project.completed, project.total);
    }
    text.paragraph().bold('Темп и усидчивость:');
    text.line().bold('🗓 Занятий:').text(` ${progress.sessions.count}`);
    const unclosed = progress.sessions.unclosedPercent;
    if (progress.sessions.count > 0) {
      text
        .line()
        .bold('⏱ Закрыто таймером:')
        .text(
          unclosed === null ? ' пока не считается' : ` ${unclosed}% занятий`,
        );
    }
    if (progress.medianMinutes !== undefined) {
      text
        .line()
        .bold(PACE_WORDS.typicalStepTime)
        .text(` ${progress.medianMinutes} мин.`);
    }
    if (progress.categories.length > 0) {
      text.paragraph().bold('Шаги по времени:');
    }
    for (const category of progress.categories) {
      text
        .line()
        .bold(
          `${category.emoji} ${category.name} (${CATEGORY_DESCS[category.name] ?? ''}):`,
        )
        .text(` ${category.count} шаг(ов)`);
    }
    if (progress.enrolledAt !== undefined) {
      text
        .paragraph()
        .bold('📅 В обучении:')
        .text(` с ${zone.formatDate(progress.enrolledAt)}`);
      if (progress.days !== undefined) {
        text.text(` (${progress.days} дн.)`);
      }
    }
    return kit.message(text.build());
  },
});
