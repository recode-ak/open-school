import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamProgressUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  GetUserStudyUcDef,
  ListStreamsUcDef,
  ReinstateStudentUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyProgressScreenDef } from '../../learning/shared/study-progress.screen';
import { StudyRecordState } from '../../learning/shared/study-record-state';
import {
  PausesCountVo,
  StudyStatusFields,
} from '../../learning/shared/study-status-data';
import { StudentOutcomeScreenDef } from '../../mentoring/set-student-outcome/student-outcome.screen';
import { silentFlag } from '../../not-received';
import { NamedPersonVo } from '../../profile/shared/person-data';
import { ProfileAuthoringScreenDef } from '../../profile/shared/profile-authoring.screen';
import { ProfileMentoringScreenDef } from '../../profile/shared/profile-mentoring.screen';
import { ProfileReviewsScreenDef } from '../../profile/shared/profile-reviews.screen';
import { OtherAchievementsVo } from '../../profile/shared/window-switch-data';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';
import { StreamCompareScreenDef } from './stream-compare.screen';

/** Поток примеров. */
const STREAM = '00000000-0000-4000-8000-0000000b0001';

/** Человек входа Б в примерах. */
const PERSON = '00000000-0000-4000-8000-0000000d0007';

/** Зачисление примеров: 01.09.2026, 15:00 по Уральску. */
const ENROLLED = Date.UTC(2026, 8, 1, 10);

/** Выпуск примеров: 20.06.2027. */
const GRADUATED = Date.UTC(2027, 5, 20, 10);

/** Выпуск весеннего потока человека в примерах входа Б: 20.06.2026, до последнего занятия рамки. */
const SPRING_GRADUATED = Date.UTC(2026, 5, 20, 10);

/** Начало учёбы человека в примерах входа Б: 02.02.2026. */
const SINCE = Date.UTC(2026, 1, 2, 10);

/** Начало счёта дней без занятий примера «с возврата»: 13 мая, после зачисления. */
const IDLE_FROM = Date.UTC(2027, 4, 13, 5);

/** Последнее занятие человека в примерах входа Б: 14.10.2026. */
const LAST_STUDY = Date.UTC(2026, 9, 14, 10);

/** Название потока примеров. */
const TITLE = 'Fullstack JavaScript — осень';

/** Запись студента примеров по номеру. */
const record = (i: number): string =>
  `00000000-0000-4000-8000-0000000e${String(i).padStart(4, '0')}`;

/** Пользователь-студент примеров по номеру: адрес профиля, не запись студента. */
const userOf = (i: number): string =>
  `00000000-0000-4000-8000-0000000d${String(i).padStart(4, '0')}`;

/** Человек в блоке студента примеров: имя задано. */
const personOf = (
  i: number,
  fields: Partial<NamedPersonVo> = {},
): NamedPersonVo => ({
  uuid: userOf(i),
  name: 'Алия Сеитова',
  nameSource: 'given',
  ...fields,
});

/** Счётчик: целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/** Прогресс «пройдено из всего». */
const Counted = (about: string) =>
  v.pipe(
    v.object({ completed: count('Пройдено'), total: count('Всего') }),
    v.description(about),
  );

/** Сводка по всему потоку: нули — как есть, строки итогов нулевые скрывает вид. */
const summary = (
  fields: Partial<{
    total: number;
    studying: number;
    left: number;
    passed: number;
    notMastered: number;
    unfinished: number;
    awaitingOutcome: number;
    paused: number;
  }>,
) => ({
  total: 0,
  studying: 0,
  left: 0,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  awaitingOutcome: 0,
  paused: 0,
  ...fields,
});

/** Студент примеров: поля блока по умолчанию — идёт в темпе, прогресс 7 из 20; `undefined` убирает поле. */
const student = (
  i: number,
  fields: Record<string, unknown> = {},
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries({
      studentId: record(i),
      userId: userOf(i),
      streamId: STREAM,
      enrolledAt: ENROLLED,
      reviews: 0,
      person: personOf(i),
      mark: '🏃',
      state: 'studying',
      status: { kind: 'onTrack' },
      lastActivity: { hours: 5 },
      signs: [],
      module: { completed: 7, total: 20 },
      projects: { completed: 2, total: 5 },
      currentProject: { title: 'Функции', completed: 3, total: 8 },
      currentLesson: { title: 'Замыкания' },
      medianMinutes: 7,
      ...fields,
    }).filter(([, value]) => value !== undefined),
  );

/** Место студента в списке: индекс с нуля; студент списка `k` — запись `record(k + 1)`. */
const place = (index: number, total: number) => ({
  position: { index, total },
  ...(index > 0 ? { prevId: record(index) } : {}),
  ...(index < total - 1 ? { nextId: record(index + 2) } : {}),
});

/** Блок записи, которая не учится: статуса, занятия и «Сейчас» (проекта и урока) у неё нет. */
const closed = (
  i: number,
  state: string,
  fields: Record<string, unknown> = {},
): Record<string, unknown> => {
  const {
    status: _status,
    lastActivity: _last,
    ...rest
  } = student(i, {
    state,
    currentProject: undefined,
    currentLesson: undefined,
    ...fields,
  });
  return rest;
};

/** Итоги учёбы человека — рамка входа Б. */
const FrameVo = v.pipe(
  v.object({
    since: F.timestamp('первого зачисления среди участий'),
    lastStudyAt: v.pipe(
      v.optional(F.timestamp('последнего занятия')),
      v.description('Последнее занятие; занятий нет — нет'),
    ),
    studyDays: v.pipe(
      v.optional(F.int('Дней занятий')),
      v.description('Различных дней школы с занятиями; нет — нет'),
    ),
    rhythm: v.pipe(
      v.optional(
        v.object({
          periodWeeks: F.int('Недель периода учёбы'),
          activeWeeks: F.int('Недель периода с занятиями'),
          longestStreak: F.int('Длиннейшая серия недель с занятиями'),
        }),
      ),
      v.description('Ритм занятий; период короче порога домена — нет'),
    ),
  }),
  v.description(
    'Итоги учёбы человека по всем участиям (вход Б); итогов нет — нет',
  ),
);

/**
 * Карточка студента в потоке: один экран с двумя входами. Вход А «по потоку»
 * (`streamId`) — из «Студенты» карточки потока: шапка потока с разбивкой,
 * студенты потока листаются, выбывшие скрыты, пока не показаны; «Профиль»,
 * «Сравнить всех», фильтр выбывших и «К потоку» только здесь. Вход Б «по
 * человеку» (`userId`) — из «Студенчества» профиля: рамка итогов учёбы
 * человека, листаются его потоки в порядке домена (запись — ключ листания),
 * имя человека не читается; кнопки окон «Менторство» и «Авторство» — по его
 * достижениям, «Поток» ведёт в карточку потока записи. Режим определяет
 * наличие `userId` в адресе; нет ни его, ни `streamId` — «студент не найден».
 * «Прогресс» (из него — история шагов) только на входе А. Общее для входов:
 * «Итог» и «Вернуть в поток» (по праву на поток показанной записи) и
 * «Отзывы» (только если отзывы о студенте за поток есть). Порядок, положение,
 * сводку и прогресс отдаёт домен, экран их не пересчитывает (DOM-18).
 *
 * @see ../../../../../frontend/streams/logic/src/view-stream-students/student-card.scode.test.ts
 */
export const StudentCardScreenDef = ScreenDef.define({
  name: 'studentCard',
  label: '🎓 Карточка студента',
  description:
    'Карточка студента в потоке, два входа. «По потоку» (из «Студенты» потока): шапка — сколько студентов, статус потока и разбивка по положению; студенты потока листаются «Пред.» и «След.» в порядке домена, выбывшие скрыты, пока их не показали; есть «Прогресс» (из него — «История шагов»), «Профиль», «Сравнить всех» и «К потоку». «По человеку» (из «Студенчество» профиля): рамка итогов учёбы — учится с какого дня, последнее занятие, дни занятий, ритм по неделям; листаются потоки человека, живые первыми; есть окна «Менторство» и «Авторство», если у человека такие достижения. В обоих: положение, зачисление, выпуск, шаги и проекты, время на шагах, типичное время на шаг, отзывы; «Итог» — тому, кто управляет потоком записи, и не для выбывшего, «Вернуть в поток» — ментору идущего потока и только выбывшему, «Отзывы» — когда отзывы о студенте за поток есть.',
  hint: 'Как учится студент в потоке',
  params: v.strictObject({
    streamId: v.optional(
      F.uuid('потока для входа «по потоку»; с `userId` не нужен'),
    ),
    userId: v.optional(
      F.uuid('человека для входа «по человеку»; нет — вход «по потоку»'),
    ),
    studentId: v.optional(
      F.uuid('записи показанного студента; нет — первый по порядку'),
    ),
    showLeft: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          'Вход «по потоку»: показать выбывших студентов; нет — скрыты',
        ),
      ),
    ),
  }),
  reads: [
    GetStreamUcDef,
    GetStreamProgressUcDef,
    GetStudentProgressUcDef,
    GetUsersByIdsUcDef,
    ListPersonAnswersUcDef,
    GetUserStudyUcDef,
    ListStreamsUcDef,
    ListCoursesUcDef,
  ],
  data: v.object({
    entry: v.pipe(
      v.picklist(['stream', 'person']),
      v.description('Вход: `stream` — по потоку, `person` — по человеку'),
    ),
    streamTitle: v.pipe(
      v.optional(v.string()),
      v.description('Название показанного потока; поток не прочитан — нет'),
    ),
    statusLabel: v.pipe(
      v.optional(v.string()),
      v.description(
        'Вход А: статус потока, значок и словами, как в карточке потока',
      ),
    ),
    summary: v.pipe(
      v.optional(
        v.object({
          total: count('Студентов в потоке'),
          studying: count('Учатся, включая ждущих итога и на паузе'),
          left: count('Выбыли'),
          passed: count('Модуль пройден'),
          notMastered: count('Модуль пройден, но не освоен'),
          unfinished: count('Модуль не пройден'),
          awaitingOutcome: count('Программа пройдена, ждут итога'),
          paused: count('На паузе'),
        }),
      ),
      v.description('Вход А: сводка по всему потоку, не по фильтру'),
    ),
    canManage: v.pipe(
      v.boolean(),
      v.description(
        'Человек управляет потоком показанной записи: ментор потока или модератор',
      ),
    ),
    canReinstate: v.pipe(
      v.boolean(),
      v.description(
        'Человек — ментор потока показанной записи и поток идёт: выбывшего можно вернуть',
      ),
    ),
    frame: v.optional(FrameVo),
    otherAchievements: OtherAchievementsVo,
    student: v.optional(
      v.pipe(
        v.object({
          studentId: F.uuid('записи студента'),
          userId: F.uuid('человека студента: адрес профиля и отзывов'),
          streamId: F.uuid('потока записи'),
          enrolledAt: F.timestamp('зачисления'),
          graduatedAt: v.pipe(
            v.optional(F.timestamp('выпуска')),
            v.description('Выпуск; запись не выпущена — нет'),
          ),
          studyMs: v.pipe(
            v.optional(F.int('Время на шагах в занятиях, мс')),
            v.description('Время на шагах; нет шагов со временем — нет'),
          ),
          reviews: count(
            'Отзывов о студенте за этот поток — от ментора и соучеников; не получены — 0 и `reviewsSilent`',
          ),
          reviewsSilent: silentFlag('сколько отзывов'),
          person: v.pipe(
            v.optional(NamedPersonVo),
            v.description(
              'Человек (вход А); профиль не прочитан или вход Б — поля нет',
            ),
          ),
          mark: v.pipe(v.string(), v.description('Значок положения студента')),
          state: StudyRecordState,
          status: v.optional(
            v.pipe(
              v.object({
                kind: v.pipe(
                  v.picklist([
                    'onTrack',
                    'idle',
                    'slowPace',
                    'longIdle',
                    'awaitsOutcome',
                    'paused',
                  ]),
                  v.description('Положение учёбы'),
                ),
                ...StudyStatusFields.entries,
              }),
              v.description('Положение учёбы; нет — запись не учится'),
            ),
          ),
          pauses: v.pipe(
            v.optional(PausesCountVo),
            v.description(
              'Паузы в потоке — у любой записи, где они были, и при итоге, и у ушедшей (К-11); не было — нет',
            ),
          ),
          lastActivity: v.optional(
            v.pipe(
              v.object({
                hours: v.pipe(v.number(), v.description('Часов назад')),
              }),
              v.description(
                'Последнее занятие; нет — записи не учатся или занятий не было',
              ),
            ),
          ),
          signs: v.pipe(
            v.array(
              v.picklist([
                'passed',
                'not_mastered',
                'unfinished',
                'never_started',
                'left_voluntarily',
                'stopped_studying',
              ]),
            ),
            v.description(
              'Признаки исхода записи: по ним выбывшему называется причина',
            ),
          ),
          module: Counted('Шаги модуля'),
          projects: Counted('Проекты модуля'),
          currentProject: v.optional(
            v.pipe(
              v.object({
                title: v.pipe(v.string(), v.description('Название проекта')),
                completed: count('Шагов проекта пройдено'),
                total: count('Шагов в проекте'),
              }),
              v.description('Текущий проект; нет — программа пройдена'),
            ),
          ),
          currentLesson: v.optional(
            v.pipe(
              v.object({
                title: v.pipe(v.string(), v.description('Название урока')),
              }),
              v.description('Текущий урок; нет — программа пройдена'),
            ),
          ),
          medianMinutes: v.optional(
            v.pipe(
              v.number(),
              v.description('Типичное время на шаг, минут; нет — шагов нет'),
            ),
          ),
        }),
        v.description(
          'Показанный студент; нет — студентов нет или все выбывшие скрыты',
        ),
      ),
    ),
    place: v.optional(
      v.pipe(
        v.object({
          position: v.object({
            index: count('Номер записи в показанном списке, с нуля'),
            total: v.pipe(
              v.number(),
              v.integer(),
              v.minValue(1),
              v.description('Записей в показанном списке'),
            ),
          }),
          prevId: v.optional(
            F.uuid('записи предыдущей карточки; нет — первая'),
          ),
          nextId: v.optional(
            F.uuid('записи следующей карточки; нет — последняя'),
          ),
        }),
        v.description(
          'Место карточки в показанном списке и её соседи для листания',
        ),
      ),
    ),
  }),
  actions: {
    prev: {
      label: '◀️ Пред.',
      description:
        'Предыдущая карточка: вход А — студент потока с тем же фильтром, вход Б — предыдущий поток человека.',
      hint: 'Показать предыдущую карточку',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
    next: {
      label: 'След. ▶️',
      description:
        'Следующая карточка: вход А — студент потока с тем же фильтром, вход Б — следующий поток человека.',
      hint: 'Показать следующую карточку',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
    progress: {
      label: '📊 Прогресс',
      description:
        'Вход А. Прогресс показанного студента; история шагов — из него.',
      hint: 'Подробно о прогрессе студента',
      to: (): readonly AnyScreenDef[] => [StudyProgressScreenDef],
    },
    result: {
      label: '🎯 Итог',
      description:
        'Поставить итог показанному студенту; только тому, кто управляет потоком записи, и не выбывшему. Вход А: после итога открывается следующий студент.',
      hint: 'Поставить итог по модулю',
      to: (): readonly AnyScreenDef[] => [StudentOutcomeScreenDef],
    },
    profile: {
      label: '👤 Профиль',
      description:
        'Вход А. Профиль показанного студента: имя, достижения, связь с ним; видна, когда профиль студента прочитан.',
      hint: 'Посмотреть профиль',
      to: (): readonly AnyScreenDef[] => [ProfileScreenDef],
    },
    stream: {
      label: '🔎 Поток',
      description:
        'Вход Б. Карточка потока показанной записи: статус, даты, ментор.',
      hint: 'Открыть поток, в котором учился человек',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    reviews: {
      label: '📥 Отзывы',
      description:
        'Отзывы о показанном студенте за поток записи в роли студента; видна, когда они есть.',
      hint: 'Что пишут о студенте в этом потоке',
      to: (): readonly AnyScreenDef[] => [ProfileReviewsScreenDef],
    },
    compare: {
      label: '📋 Сравнить всех',
      description: 'Вход А. Таблица всех студентов потока с сортировками.',
      hint: 'Сравнить студентов потока',
      to: (): readonly AnyScreenDef[] => [StreamCompareScreenDef],
    },
    reinstate: {
      label: '↩️ Вернуть в поток',
      description:
        'Возвращает показанного ушедшего студента в идущий поток: он снова учится с прежним прогрессом и получает сообщение; только ментору потока записи, пока поток идёт. После возврата — карточка того же студента.',
      hint: 'Студент снова учится с прежним прогрессом и получит сообщение',
      uc: ReinstateStudentUcDef,
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
      confirm: {
        label: 'Вернуть студента в поток?',
        description:
          'Студент получит сообщение и продолжит с прежним прогрессом',
      },
    },
    mentoring: {
      label: '🧭 Менторство',
      description:
        'Вход Б. Окно «Менторство» того же человека; видно, если он вёл потоки.',
      hint: 'Какие потоки вёл человек',
      to: (): readonly AnyScreenDef[] => [ProfileMentoringScreenDef],
    },
    authoring: {
      label: '✍️ Авторство',
      description:
        'Вход Б. Окно «Авторство» того же человека; видно, если он писал курсы.',
      hint: 'Что написал человек',
      to: (): readonly AnyScreenDef[] => [ProfileAuthoringScreenDef],
    },
    showLeft: {
      label: '🚪 Показать выбывших',
      description:
        'Вход А. Листание вместе с выбывшими; показанный студент остаётся.',
      hint: 'Посмотреть и тех, кто выбыл из потока',
    },
    hideLeft: {
      label: '🙈 Скрыть выбывших',
      description:
        'Вход А. Листание без выбывших; если показан выбывший — открывается первый из остальных.',
      hint: 'Убрать выбывших из листания',
    },
    toStream: {
      label: '⬅️ К потоку',
      description: 'Вход А. Возврат в карточку потока.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  catches: [StudentErrors.NOT_ABANDONED, StudentErrors.NOT_FOUND],
  examples: {
    byStreamStudying: {
      label: 'Учится (ментор)',
      description:
        'Студент в темпе, ментор потока: прогресс, итог и сравнение; листание в обе стороны.',
      params: { streamId: STREAM, studentId: record(2) },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, studying: 3 }),
        canManage: true,
        canReinstate: false,
        student: student(2),
        place: place(1, 3),
      },
    },
    byStreamStudyingGuest: {
      label: 'Учится (без права управлять)',
      description: 'Тот же студент без права управлять потоком: «Итог» скрыт.',
      params: { streamId: STREAM, studentId: record(2) },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, studying: 3 }),
        canManage: false,
        canReinstate: false,
        student: student(2, {
          mark: '⚠️',
          person: personOf(2, { name: 'Дана Вымышленная' }),
          status: { kind: 'idle', days: 4 },
          lastActivity: { hours: 96 },
        }),
        place: place(1, 3),
      },
    },
    byStreamPaused: {
      label: 'На паузе',
      description:
        'Студент на паузе по 27 мая: «Статус: ⏸ на паузе по …» без дней и темпа, строка пауз в потоке; в сводке «учатся» — ждущие итога и на паузе одной скобкой.',
      params: { streamId: STREAM, studentId: record(4) },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({
          total: 18,
          studying: 16,
          left: 2,
          awaitingOutcome: 1,
          paused: 1,
        }),
        canManage: true,
        canReinstate: false,
        student: student(4, {
          mark: '⏸',
          person: personOf(4, { name: 'Марина Ким' }),
          status: { kind: 'paused', lastDay: '2027-05-27' },
          pauses: { count: 2, days: 18, termDays: 30 },
          lastActivity: { hours: 72 },
        }),
        place: place(3, 18),
      },
    },
    byStreamIdleSince: {
      label: 'Без занятий с возврата, после паузы',
      description:
        'Счёт дней без занятий — не от последнего занятия (вернулся в поток 13 мая), и в простое была пауза по 27 мая: «🛑 Без занятий: 12 дн., не считая паузы по 27 мая; счёт — с 13 мая» рядом с «Последним занятием» 40 дн. назад.',
      params: { streamId: STREAM, studentId: record(1) },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, studying: 3 }),
        canManage: true,
        canReinstate: false,
        student: student(1, {
          mark: '🛑',
          status: {
            kind: 'longIdle',
            days: 12,
            from: IDLE_FROM,
            pauseLastDay: '2027-05-27',
          },
          pauses: { count: 1, days: 7, termDays: 30 },
          lastActivity: { hours: 960 },
        }),
        place: place(0, 3),
      },
    },
    byStreamAwaiting: {
      label: 'Ждёт итога',
      description:
        'Первый студент прошёл программу и ждёт итога: проекта и урока нет, итоги потока в шапке.',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({
          total: 4,
          studying: 3,
          passed: 1,
          awaitingOutcome: 2,
        }),
        canManage: true,
        canReinstate: false,
        student: student(1, {
          mark: '⏳',
          state: 'programDone',
          status: { kind: 'awaitsOutcome' },
          module: { completed: 20, total: 20 },
          projects: { completed: 5, total: 5 },
          currentProject: undefined,
          currentLesson: undefined,
        }),
        place: place(0, 4),
      },
    },
    byStreamOutcome: {
      label: 'Итог есть',
      description:
        'Последний в порядке студент с итогом «модуль пройден»: статуса и последнего занятия нет, «След.» скрыта.',
      params: { streamId: STREAM, studentId: record(4) },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({
          total: 4,
          studying: 3,
          passed: 1,
          awaitingOutcome: 2,
        }),
        canManage: true,
        canReinstate: false,
        student: closed(4, 'advanced', {
          mark: '✅',
          graduatedAt: GRADUATED,
          studyMs: 36_000_000,
          module: { completed: 20, total: 20 },
          projects: { completed: 5, total: 5 },
        }),
        place: place(3, 4),
      },
    },
    byStreamLeft: {
      label: 'Выбыл',
      description:
        'Выбывший показан по фильтру, поток идёт: причина ухода названа мягко, «Итог» скрыт, доступны «Вернуть в поток» и «Скрыть выбывших».',
      params: { streamId: STREAM, studentId: record(3), showLeft: true },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, studying: 2, left: 1 }),
        canManage: true,
        canReinstate: true,
        student: closed(3, 'left', {
          mark: '🚫',
          person: personOf(3, { name: 'Ерлан Примеров' }),
          signs: ['left_voluntarily'],
          module: { completed: 8, total: 20 },
        }),
        place: place(2, 3),
      },
    },
    byStreamLeftClosed: {
      label: 'Выбыл, поток не идёт',
      description:
        'Выбывший показан по фильтру, но поток не идёт (набор или завершён): «Вернуть в поток» скрыта.',
      params: { streamId: STREAM, studentId: record(3), showLeft: true },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, studying: 2, left: 1 }),
        canManage: true,
        canReinstate: false,
        student: closed(3, 'left', {
          mark: '🚫',
          person: personOf(3, { name: 'Ерлан Примеров' }),
          signs: ['left_voluntarily'],
          module: { completed: 8, total: 20 },
        }),
        place: place(2, 3),
      },
    },
    byStreamSingle: {
      label: 'Единственный студент',
      description: 'В потоке один студент: листания нет.',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 1, studying: 1 }),
        canManage: true,
        canReinstate: false,
        student: student(1),
        place: place(0, 1),
      },
    },
    byStreamNoName: {
      label: 'Без профиля',
      description: 'У студента нет профиля: вместо имени — «Студент».',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 2, studying: 2 }),
        canManage: true,
        canReinstate: false,
        student: student(1, { person: undefined }),
        place: place(0, 2),
      },
    },
    byStreamTemporary: {
      label: 'Временное имя',
      description:
        'Студент ещё не указал имя: показано как есть — «Без имени».',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 2, studying: 2 }),
        canManage: true,
        canReinstate: false,
        student: student(1, {
          person: personOf(1, { name: 'Алия', nameSource: 'default' }),
        }),
        place: place(0, 2),
      },
    },
    byStreamLongest: {
      label: 'Самое длинное',
      description:
        'Длинные имя, проект и урок: блок остаётся в пределах сообщения.',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 2, studying: 2 }),
        canManage: true,
        canReinstate: false,
        student: student(1, {
          person: personOf(1, {
            name: 'Константин Александрович Вымышленный-Примеров',
          }),
          currentProject: {
            title:
              'Асинхронное программирование: промисы, async/await и работа с сетью',
            completed: 11,
            total: 12,
          },
          currentLesson: {
            title: 'Обработка ошибок в цепочках промисов и отмена запросов',
          },
          medianMinutes: 128,
        }),
        place: place(0, 2),
      },
    },
    byStreamWaiting: {
      label: 'Зачислен до старта',
      description:
        'Студент зачислен, поток ещё не запущен: статуса и последнего занятия нет.',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 2, studying: 2 }),
        canManage: true,
        canReinstate: false,
        student: closed(1, 'waiting', {
          module: { completed: 0, total: 20 },
          projects: { completed: 0, total: 5 },
          currentProject: undefined,
          currentLesson: undefined,
          medianMinutes: undefined,
        }),
        place: place(0, 2),
      },
    },
    byStreamAllLeft: {
      label: 'Все выбыли',
      description:
        'Все студенты выбыли и скрыты: блока нет, доступно «Показать выбывших».',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, left: 3 }),
        canManage: true,
        canReinstate: false,
      },
    },
    byStreamEmpty: {
      label: 'Студентов нет',
      description: 'В потоке пока нет студентов: только «К потоку».',
      params: { streamId: STREAM },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({}),
        canManage: true,
        canReinstate: false,
      },
    },
    withReviews: {
      label: 'Есть отзывы',
      description:
        'Вход по потоку: о студенте за этот поток есть отзывы — число в блоке и кнопка «Отзывы»; без отзывов в блоке «Отзывов нет» и кнопки нет.',
      params: { streamId: STREAM, studentId: record(2) },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, studying: 3 }),
        canManage: true,
        canReinstate: false,
        student: student(2, { reviews: 2, studyMs: 19_800_000 }),
        place: place(1, 3),
      },
    },
    reviewsSilent: {
      label: 'Число отзывов не получено',
      description:
        'Вход по потоку, сервис отзывов не ответил: на месте числа — «[данные не получены]», кнопки «Отзывы» нет.',
      params: { streamId: STREAM, studentId: record(2) },
      data: {
        entry: 'stream',
        streamTitle: TITLE,
        statusLabel: '🔵 Идёт обучение',
        summary: summary({ total: 3, studying: 3 }),
        canManage: true,
        canReinstate: false,
        student: student(2, { reviewsSilent: true, studyMs: 19_800_000 }),
        place: place(1, 3),
      },
    },
    byPerson: {
      label: 'По человеку: живой поток',
      description:
        'Вход «Студенчество» профиля: рамка итогов учёбы человека — с какого дня, последнее занятие, дни и ритм; первая карточка из трёх, поток идёт; кнопки окон «Менторство» и «Авторство».',
      params: { userId: PERSON },
      data: {
        entry: 'person',
        streamTitle: TITLE,
        canManage: false,
        canReinstate: false,
        frame: {
          since: SINCE,
          lastStudyAt: LAST_STUDY,
          studyDays: 41,
          rhythm: { periodWeeks: 36, activeWeeks: 24, longestStreak: 9 },
        },
        otherAchievements: ['mentor', 'author'],
        student: student(1, {
          person: undefined,
          userId: PERSON,
          studyMs: 19_800_000,
          reviews: 1,
        }),
        place: place(0, 3),
      },
    },
    byPersonFinished: {
      label: 'По человеку: пройденный поток',
      description:
        'Вторая карточка человека: модуль пройден — зачисление и выпуск с датами, прогресс 20 из 20 и время на шагах, статуса и последнего занятия нет; рамка итогов на каждой карточке; читатель управляет потоком — рядом с «Прогрессом» виден «Итог».',
      params: { userId: PERSON, studentId: record(2) },
      data: {
        entry: 'person',
        streamTitle: 'Основы JavaScript — весна',
        canManage: true,
        canReinstate: false,
        frame: { since: SINCE, lastStudyAt: LAST_STUDY, studyDays: 41 },
        student: closed(2, 'advanced', {
          person: undefined,
          userId: PERSON,
          mark: '✅',
          enrolledAt: SINCE,
          graduatedAt: SPRING_GRADUATED,
          studyMs: 36_000_000,
          module: { completed: 20, total: 20 },
          projects: { completed: 5, total: 5 },
        }),
        place: place(1, 3),
      },
    },
    byPersonLeft: {
      label: 'По человеку: ушёл из потока',
      description:
        'Последняя карточка человека: ушёл сам, поток идёт и читатель — его ментор: доступны «Вернуть в поток» и «Отзывы»; рамка только с началом учёбы.',
      params: { userId: PERSON, studentId: record(3) },
      data: {
        entry: 'person',
        streamTitle: 'Fullstack JavaScript — зима',
        canManage: true,
        canReinstate: true,
        frame: { since: SINCE },
        student: closed(3, 'left', {
          person: undefined,
          userId: PERSON,
          mark: '🚫',
          signs: ['left_voluntarily'],
          module: { completed: 8, total: 20 },
          medianMinutes: undefined,
          reviews: 1,
        }),
        place: place(2, 3),
      },
    },
    byPersonLeftPauses: {
      label: 'По человеку: ушёл, паузы были',
      description:
        'Карточка ушедшего, у которого в потоке были паузы: строка «⏸ Паузы в потоке» остаётся под «Статусом» (К-11).',
      params: { userId: PERSON, studentId: record(3) },
      data: {
        entry: 'person',
        streamTitle: 'Fullstack JavaScript — зима',
        canManage: false,
        canReinstate: false,
        frame: { since: SINCE },
        student: closed(3, 'left', {
          person: undefined,
          userId: PERSON,
          mark: '🚫',
          signs: ['stopped_studying'],
          pauses: { count: 3, days: 30, termDays: 30 },
          module: { completed: 8, total: 20 },
          medianMinutes: undefined,
        }),
        place: place(2, 3),
      },
    },
  },
});
