import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import {
  MentorStreamsScreenDef,
  StreamLaunchedNotificationDef,
  StudyHubScreenDef,
} from '@o-scl/ui';
import { expectOk, testTrace } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { completeStudent, letReviewsExpire } from '../helpers/student-fate';
import {
  CORE_EDUCATION_WORLD,
  type PersonDef,
  type StreamDef,
  type StudentDef,
  type WorldDefinition,
} from '../worlds';
import { deterministicUuid } from '../worlds/uuid';

/**
 * E2E жизненного цикла потока на карточке беседы (S02m). Путь (П): ментор
 * «🛠️ Менторинг → строка потока → 🚀 Запустить → Да» — поток идёт, карточка
 * перечитана, зачисленному выдан первый шаг сквозь настоящий домен; ему
 * приходит «поток начался», «🎓 Начать учёбу» ведёт в «Мою учёбу» потока.
 * Пока зачисленный учится, «Завершить» отключена; итог последнему и конец
 * отзывов — ментору «📋 Новая задача» «поток можно завершить».
 *
 * Граница: тексты — снимки, ветки — код экрана. Подтверждение и «Нет»,
 * кнопки по правам (чужой ментор, модератор), завершение и архив,
 * отказы домена («студенты без исхода», устаревшая карточка) — тесты кода
 * карточки (`stream-card.scode.test.ts`), флагов `GetStreamUc`, политики и UC
 * потока; здесь их не повторяем.
 *
 * Мир — `core-education` плюс поток набора ментора `dev` с одним зачисленным.
 */

const COURSE_ID = 'cb000001-0000-4000-8000-000000000001';
const MODULE_ID = 'ab000001-0000-4000-8000-000000000001';
const PROJECT_ID = 'bb000001-0000-4000-8000-000000000001';
const LESSON_ID = 'cb000001-0000-4000-8000-000000000002';
const STEP1_ID = 'db000001-0000-4000-8000-000000000001';
const STEP2_ID = 'db000002-0000-4000-8000-000000000002';

const streamId = (key: string): string => deterministicUuid(`stream:${key}`);
const studentId = (key: string): string => deterministicUuid(`student:${key}`);

const TG = {
  mentor: 1004,
  enrolled: 1201,
};

const MENTORING = '🛠️ Менторинг';
const NEXT_PAGE = MentorStreamsScreenDef.actions.next.label;
const LAUNCH = '🚀 Запустить';
const COMPLETE = '✅ Завершить';
const COMPLETE_BLOCKED = '🚫 ✅ Завершить';

function learner(key: string, name: string, telegramId: number): PersonDef {
  return { key, name, telegramId, registeredAt: 'T-90d' };
}

const LAUNCH_STREAM: StreamDef = {
  key: 'stream-launch',
  uuid: streamId('stream-launch'),
  title: 'JS Core — набор',
  description: 'Поток «JS Core — набор» для e2e жизненного цикла.',
  courseKey: 'course-lifecycle',
  moduleKey: 'mod-lifecycle',
  mentorKey: 'dev',
  status: 'enrollment',
  startedAt: 'T-20d',
};

const LIFECYCLE_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'stream-lifecycle',
  description: 'core-education и поток набора с зачисленным для e2e запуска',
  persons: [
    ...(CORE_EDUCATION_WORLD.persons ?? []),
    learner('learner-enrolled', 'Зачисленный', TG.enrolled),
  ],
  courses: [
    ...(CORE_EDUCATION_WORLD.courses ?? []),
    {
      key: 'course-lifecycle',
      uuid: COURSE_ID,
      title: 'Курс «Жизненный цикл»',
      description: 'Курс для e2e сценариев потоков.',
      authorKey: 'dev',
      modules: [
        {
          key: 'mod-lifecycle',
          uuid: MODULE_ID,
          title: 'Модуль «Жизненный цикл»',
          description: 'Модуль с двумя шагами.',
          projects: [
            {
              key: 'proj-lifecycle',
              uuid: PROJECT_ID,
              title: 'Проект потока',
              lessons: [
                {
                  key: 'less-lifecycle',
                  uuid: LESSON_ID,
                  title: 'Урок потока',
                  steps: [
                    {
                      key: 'step-one',
                      uuid: STEP1_ID,
                      description: 'Первый шаг',
                      content: 'Тело первого шага.',
                    },
                    {
                      key: 'step-two',
                      uuid: STEP2_ID,
                      description: 'Второй шаг',
                      content: 'Тело второго шага.',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  streams: [...(CORE_EDUCATION_WORLD.streams ?? []), LAUNCH_STREAM],
  students: [
    ...(CORE_EDUCATION_WORLD.students ?? []),
    {
      key: 'stud-enrolled',
      personKey: 'learner-enrolled',
      streamKey: 'stream-launch',
      enrolledAt: 'T-5d',
      status: 'enrolled',
      steps: [],
    } satisfies StudentDef,
  ],
};

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

describe('E2E: жизненный цикл потока — запуск', () => {
  let world: SchoolWorld;
  let mentor: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('stream-lifecycle-e2e', {
      world: LIFECYCLE_WORLD,
    });
    mentor = world.person('dev');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  // ── Хелперы ──

  /** /start → «🛠️ Менторинг» → строка потока (листая «Мои потоки» по восемь). */
  async function openStreamCard(
    person: SchoolPerson,
    row: string,
  ): Promise<void> {
    await person.say('/start');
    await person.press(MENTORING);
    while (!labelsOfLast(person).includes(row)) {
      if (!labelsOfLast(person).includes(NEXT_PAGE)) {
        throw new Error(`нет строки «${row}» в «Моих потоках»`);
      }
      await person.press(NEXT_PAGE);
    }
    await person.press(row);
  }

  /** Поток после сценария: статус — глазами ментора-владельца. */
  async function streamState(key: string) {
    const owner = await world.core.app.userByTelegramId(TG.mentor);
    return expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        GetStreamUcDef.command({ streamId: streamId(key) }),
        owner,
        testTrace(),
      ),
    );
  }

  /** Запись студента после сценария. */
  async function studentRecord(key: string) {
    const owner = await world.core.app.userByTelegramId(TG.mentor);
    return expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        GetStudentProgressUcDef.command({ studentId: studentId(key) }),
        owner,
        testTrace(),
      ),
    ).student;
  }

  test('«Да» на подтверждении запуска — поток идёт, карточка перечитана, первый шаг выдан студентам', async () => {
    await openStreamCard(mentor, '🟡 JS Core — набор');
    expect(labelsOfLast(mentor)).toContain(LAUNCH);

    await mentor.press(LAUNCH);
    await mentor.press('Да');

    expect(mentor.last().text).toContain('JS Core — набор');
    expect(labelsOfLast(mentor)).toContain(COMPLETE_BLOCKED);
    expect(labelsOfLast(mentor)).not.toContain(LAUNCH);
    expect((await streamState('stream-launch')).status).toBe('active');
    const record = await studentRecord('stud-enrolled');
    expect(record.status).toBe('active');
    expect(record.steps).toHaveLength(1);
    expect(record.steps[0]?.stepId).toBe(STEP1_ID);
    expect(record.steps[0]?.status).toBe('issued');
  });

  test('после запуска зачисленный получает «поток начался» с «🎓 Начать учёбу» — она ведёт в «Мою учёбу» этого потока', async () => {
    const learner = world.person('learner-enrolled');
    await openStreamCard(mentor, '🟡 JS Core — набор');
    await mentor.press(LAUNCH);
    await mentor.press('Да');
    await world.settled();

    const launched = learner
      .lines()
      .findLast((line) => line.text.includes('начался'));
    if (launched === undefined) throw new Error('нет сообщения о старте');
    expect(launched.text).toContain('«JS Core — набор»');
    const study = StreamLaunchedNotificationDef.linkLabel(StudyHubScreenDef);
    if (study === undefined) throw new Error('нет ссылки на «Мою учёбу»');
    await learner.pressIn('начался', study);

    expect(learner.last().text).toContain('Поток: JS Core — набор');
  });

  test('пока зачисленный учится, «Завершить» отключена; последнему — итог, отзывов ждать больше нечего — ментору «📋 Новая задача» «поток можно завершить»', async () => {
    await openStreamCard(mentor, '🟡 JS Core — набор');
    await mentor.press(LAUNCH);
    await mentor.press('Да');
    await world.settled();
    expect(labelsOfLast(mentor)).toContain(COMPLETE_BLOCKED);
    expect(labelsOfLast(mentor)).not.toContain(COMPLETE);
    const before = mentor.lines().length;

    await completeStudent(world.core.app, {
      callerTelegramId: TG.mentor,
      streamId: streamId('stream-launch'),
      studentId: studentId('stud-enrolled'),
      outcome: 'advanced',
    });
    await world.settled();

    const completable = () =>
      mentor
        .lines()
        .slice(before)
        .filter((line) => line.text.includes('можно завершить'));
    // Отзывы ещё пишут: поток не закрыть
    expect(completable()).toEqual([]);
    await letReviewsExpire(world.core);
    await world.settled();

    const notices = completable();
    // Текст «Новой задачи» держит снимок карточек бота — здесь: одно, о
    // нужном потоке.
    expect(notices).toHaveLength(1);
    expect(notices[0]?.text).toContain('«JS Core — набор»');
  });
});
