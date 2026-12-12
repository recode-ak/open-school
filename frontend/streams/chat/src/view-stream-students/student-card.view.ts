import {
  ProgressBar,
  StreamBreakdownLines,
  StudyDuration,
  StudyStatusLines,
} from '@o-scl/fe-app';
import { PACE_WORDS } from '@o-scl/fe-learning-chat/public';
import { MENTORING_WORDS } from '@o-scl/fe-profile-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { StudentCardScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

type Data = DataOf<typeof StudentCardScreenDef>;
type Student = NonNullable<Data['student']>;

/** Слово вместо имени, когда профиль студента не прочитан. */
const NO_PERSON = 'Студент';

/** Черта между сводкой потока и текущим студентом. */
const DIVIDER = '—————';

/** Слова карточки студента: строка без данных не рисуется. */
class StudentCardText {
  constructor(
    private readonly text: TextBuilder,
    private readonly zone: LocalZone,
  ) {}

  /** Вход А, сверху: сводка потока — студентов, статус и разбивка по положению. */
  summary(summary: NonNullable<Data['summary']>, statusLabel: string): void {
    this.text
      .bold(MENTORING_WORDS.studentsLabel)
      .text(` ${summary.total}`)
      .line()
      .bold('Статус потока:')
      .text(` ${statusLabel}`);
    for (const line of StreamBreakdownLines.of(summary)) {
      this.text.line().text(`  ${line}`);
    }
  }

  /** Вход Б, сверху: итоги учёбы человека. */
  frame(frame: NonNullable<Data['frame']>): void {
    const lines: [string, string][] = [
      ['📅 Первое зачисление:', this.zone.formatDate(frame.since)],
    ];
    if (frame.lastStudyAt !== undefined) {
      lines.push([
        '🕐 Последнее занятие:',
        this.zone.formatDate(frame.lastStudyAt),
      ]);
    }
    if (frame.studyDays !== undefined) {
      lines.push(['📆 Дней занятий:', String(frame.studyDays)]);
    }
    if (frame.rhythm !== undefined) {
      const { activeWeeks, periodWeeks, longestStreak } = frame.rhythm;
      lines.push([
        '🗓 Недель с занятиями:',
        `${activeWeeks} из ${periodWeeks} · самая долгая серия: ${longestStreak}`,
      ]);
    }
    lines.forEach(([label, value], at) => {
      if (at > 0) this.text.line();
      this.text.bold(label).text(` ${value}`);
    });
  }

  /**
   * Блок записи: заголовок, строки статуса, зачисление и выпуск, прогресс,
   * проект и урок, время на шагах, темп, отзывы.
   */
  student(data: NonNullable<Data>, student: Student): void {
    this.heading(data, student);
    const headline = StudyStatusLines.headline(student.state, student.signs);
    if (headline !== undefined) {
      this.text.line().bold('Статус:').text(` ${headline}`);
    }
    for (const line of StudyStatusLines.details(
      student.status,
      student.lastActivity,
    )) {
      this.text.line().text(line);
    }
    this.text
      .line()
      .bold('⏳ Зачисление:')
      .text(` ${this.zone.formatDate(student.enrolledAt)}`);
    if (student.graduatedAt !== undefined) {
      this.text
        .line()
        .bold('🎓 Выпуск:')
        .text(` ${this.zone.formatDate(student.graduatedAt)}`);
    }

    const module = ProgressBar.of(
      student.module.completed,
      student.module.total,
    );
    this.text
      .paragraph()
      .bold('📊 Прогресс по модулю:')
      .text(` ${module.text} · ${module.percent}%`)
      .line()
      .bold('📁 Проекты:')
      .text(` ${student.projects.completed} из ${student.projects.total}`);

    const project = student.currentProject;
    if (project !== undefined) {
      this.text
        .line()
        .bold(`📁 Проект «${project.title}»:`)
        .text(` ${project.completed}/${project.total}`);
    }
    if (student.currentLesson !== undefined) {
      this.text
        .line()
        .bold('📝 Урок:')
        .text(` «${student.currentLesson.title}»`);
    }
    if (student.studyMs !== undefined) {
      this.text
        .line()
        .bold('⏱ Время на шагах:')
        .text(` ${StudyDuration.of(student.studyMs)}`);
    }
    const pace = [
      student.medianMinutes === undefined
        ? undefined
        : `${student.medianMinutes} мин.`,
      student.category === undefined
        ? undefined
        : `${student.category.emoji} ${student.category.name}`,
    ].filter((part) => part !== undefined);
    if (pace.length > 0) {
      this.text
        .line()
        .bold(PACE_WORDS.typicalStepTime)
        .text(` ${pace.join(' · ')}`);
    }
    this.text.paragraph();
    if (student.reviews > 0) {
      this.text.bold('📥 Отзывы:').text(` ${student.reviews}`);
    } else this.text.text(MENTORING_WORDS.noReviews);
  }

  /**
   * Заголовок блока записи: вход А — «Студент i из N» и имя, вход Б —
   * «Поток i из N» и название потока; номера нет, когда запись одна.
   */
  private heading(data: NonNullable<Data>, student: Student): void {
    const place = data.place;
    const at =
      place !== undefined && place.position.total > 1
        ? ` ${place.position.index + 1} из ${place.position.total}`
        : '';
    if (data.entry === 'person') {
      const title =
        data.streamTitle === undefined
          ? 'Поток не найден'
          : `«${data.streamTitle}»`;
      this.text.bold(`Поток${at}:`).text(` ${student.mark} `).bold(title);
      return;
    }
    const who = student.person === undefined ? NO_PERSON : student.person.name;
    this.text.bold(`Студент${at}:`).text(` ${student.mark} `).bold(who);
  }
}

/** Пустое состояние без студента: вход Б — участий нет; вход А — студентов нет или все выбыли. */
const emptyText = (data: NonNullable<Data>): string => {
  if (data.entry === 'person') return 'Участий в потоках пока нет.';
  return data.summary !== undefined && data.summary.total > 0
    ? 'Все студенты выбыли'
    : 'Студентов пока нет';
};

/**
 * Карточка студента в беседе, ветвление по входу. Вход А: заголовок с
 * названием потока, сводка (сколько, статус, ненулевые строки положения),
 * под чертой «Студент i из N» и его блок. Вход Б: «Студенчество», рамка
 * итогов учёбы человека, под чертой «Поток i из N» и блок записи. Строки без
 * данных не рисуются. Данные и кнопки готовит код экрана; здесь только текст
 * и ряды: листание, затем окна «Менторство» и «Авторство».
 *
 * @see ./student-card.view.test.ts
 */
export const StudentCardView = ScreenPresenter.of(StudentCardScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(StudentCardScreenDef.label);
    const zone = LocalZone.of(context.timeZone);
    const text = new TextBuilder();
    const words = new StudentCardText(text, zone);
    if (data.entry === 'person') {
      text.bold('🎓 Студенчество');
      if (data.frame !== undefined) {
        text.paragraph();
        words.frame(data.frame);
      }
    } else {
      text.bold(`👥 Студенты — «${data.streamTitle ?? ''}»`).paragraph();
      if (data.summary !== undefined) {
        words.summary(data.summary, data.statusLabel ?? '');
      }
    }

    if (data.student === undefined) {
      text.paragraph().text(emptyText(data));
    } else {
      text.paragraph().text(DIVIDER).paragraph();
      words.student(data, data.student);
    }
    return kit.message(
      text.build(),
      ViewRows.of(kit.options)
        .join('pages', ['prev', 'next'])
        .join('study', ['progress', 'result'])
        .join('links', ['profile', 'stream', 'reviews'])
        .join('stream-tools', ['compare', 'showLeft', 'hideLeft'])
        .join('windows', ['mentoring', 'authoring']).options,
    );
  },
});
