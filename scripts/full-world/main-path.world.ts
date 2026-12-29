import { U7_SCHOOL_STATIC } from '@o-scl/assembly';
import type { WorldDefinition } from '../../runners/bot/tests/worlds';

export const STUDENT_ID = 'a1000000-0000-4000-8000-000000000002';
/** Приходит, когда путь выпуска уже пройден: на нём проверяют перебои. */
export const NEWCOMER_ID = 'a1000000-0000-4000-8000-000000000003';
export const STREAM = {
  uuid: 'a1000000-0000-4000-8000-000000000010',
  title: 'Проба — поток',
  keyword: 'proba',
};
export const PROJECT = 'Первый проект';

const lesson = (n: number) => ({
  key: `lesson-${n}`,
  title: `Урок ${n}`,
  steps: [1, 2].map((s) => ({
    key: `step-${n}-${s}`,
    description: `Шаг ${n}.${s}`,
    content: `Тело ${n}.${s}`,
  })),
});

/**
 * Мир пути выпуска: поток идёт, студента в нём ещё нет. Ментор — настоящий:
 * production берёт списки школы из кода, тестовых людей в них нет.
 */
export const MAIN_PATH_WORLD: WorldDefinition = {
  name: 'full-world-main-path',
  persons: [
    {
      key: 'mentor',
      uuid: U7_SCHOOL_STATIC.mentors[0],
      name: 'Ментор',
      telegramId: 2001,
      author: true,
      moderator: true,
    },
    { key: 'anna', uuid: STUDENT_ID, name: 'Аня', telegramId: 2002 },
    { key: 'boris', uuid: NEWCOMER_ID, name: 'Борис', telegramId: 2003 },
  ],
  courses: [
    {
      key: 'course',
      title: 'Курс',
      description: 'Курс пути',
      authorKey: 'mentor',
      modules: [
        {
          key: 'module',
          title: 'Модуль',
          projects: [
            {
              key: 'project',
              title: PROJECT,
              lessons: [1, 2, 3].map(lesson),
            },
          ],
        },
      ],
    },
  ],
  streams: [
    {
      key: 'stream',
      uuid: STREAM.uuid,
      title: STREAM.title,
      description: 'Идёт',
      courseKey: 'course',
      moduleKey: 'module',
      mentorKey: 'mentor',
      status: 'active',
      startedAt: 'T-2d',
      enrollmentKey: STREAM.keyword,
    },
  ],
};
