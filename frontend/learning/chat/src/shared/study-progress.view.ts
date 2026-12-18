import { CountedNoun, ProgressBar, StudyStatusLines } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { StudyProgressScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { PACE_WORDS } from './pace-words';
import { StepTimeBandText } from './step-time-band-text';

/** Кто видит прогресс: экран публичен — человек знает, что о нём видно. */
const SEEN_BY_ALL = '👁 Прогресс и историю шагов видят все в школе';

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
 * Общий прогресс студента в беседе: заголовок по аудитории, строки
 * состояния (на паузе — «На паузе по …»), пауз в потоке и последнего
 * занятия, прогресс по модулю, по текущему проекту (пока программа не
 * пройдена), темп и усидчивость, шаги по
 * диапазонам времени (факт минутами, без оценки), дата записи по зоне места и
 * дни в обучении — готовое число домена (по дням школы), последней строкой —
 * кто это видит. Раскладка от аудитории не зависит.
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
      data,
      data.student.signs,
      zone,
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
    const { closed, unclosed } = progress.sessions;
    if (progress.sessions.count > 0) {
      text
        .line()
        .bold('⏱ Закрыто таймером:')
        .text(
          closed === 0
            ? ' пока не считается'
            : ` ${unclosed} из ${closed} завершённых`,
        );
    }
    if (progress.medianMinutes !== undefined) {
      text
        .line()
        .bold(PACE_WORDS.typicalStepTime)
        .text(` ${progress.medianMinutes} мин.`);
    }
    if (progress.stepTimes.length > 0) {
      text.paragraph().bold('Шаги по времени:');
    }
    for (const band of progress.stepTimes) {
      text
        .line()
        .bold(`${StepTimeBandText.of(band).caption()}:`)
        .text(` ${CountedNoun.STEPS.text(band.count)}`);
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
    text.paragraph().text(SEEN_BY_ALL);
    return kit.message(text.build());
  },
});
