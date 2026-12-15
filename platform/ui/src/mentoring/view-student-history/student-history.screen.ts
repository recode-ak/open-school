import {
  GetStreamUcDef,
  GetStudentHistoryUcDef,
  GetStudentProgressUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyProgressScreenDef } from '../../learning/shared/study-progress.screen';
import { PersonVo } from '../../profile/shared/person-data';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';

/** Поток примеров: поток хаба. */
const STREAM = '00000000-0000-4000-8000-0000000b0001';

/** Запись студента примеров: её id — адрес экрана. */
const RECORD = '00000000-0000-4000-8000-0000000e0001';

/** Название потока в примерах. */
const TITLE = 'Fullstack JavaScript — осень';

/** Студент примеров: человек с заданным именем; адрес профиля — его `uuid`, а не запись. */
const PERSON = {
  uuid: '00000000-0000-4000-8000-0000000d0001',
  name: 'Алия Сеитова',
  nick: 'aliya_seitova',
  nameSource: 'given',
} as const;

/** Длинные названия: проверка лимита сообщения на большом дне. */
const LONG_TITLE =
  'Fullstack JavaScript для начинающих разработчиков — осенний поток выходного дня';
const LONG_PLACE = (k: number): string =>
  `Основы JavaScript и асинхронное программирование в браузере · Функции высшего порядка и замыкания на практике — шаг ${k}/40`;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** Момент выдачи шага примеров: 01.12.2026 08:00 UTC плюс `n` часов. */
const issued = (n: number): number => Date.UTC(2026, 11, 1, 8) + n * HOUR;

/** Шаг примеров: пройден через час после выдачи, на шаг ушло 20 минут. */
const passed = (n: number, place: string) => ({
  place,
  issuedAt: issued(n),
  completedAt: issued(n) + HOUR,
  studyMs: 20 * MINUTE,
  credited: false,
});

/** Строки одной страницы: от свежего шага к давнему. */
const FIRST_PAGE = [
  {
    place: 'Основы JavaScript · Функции — шаг 2/4',
    issuedAt: issued(5),
    credited: false,
  },
  passed(4, 'Основы JavaScript · Функции — шаг 1/4'),
  {
    place: 'Основы JavaScript · Переменные — шаг 3/3',
    issuedAt: issued(3),
    completedAt: issued(3) + HOUR,
    credited: true,
  },
  passed(2, 'Основы JavaScript · Переменные — шаг 2/3'),
  passed(1, 'Основы JavaScript · Переменные — шаг 1/3'),
];

/** Число с нуля: номер страницы и подобное. */
const index = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/** Целое от единицы: число страниц, частей. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(1), v.description(about));

/**
 * Календарный день места беседы, `ГГГГ-ММ-ДД`: день, а не момент — момент
 * (DOM-12) зависел бы от зоны, а границы дня уже посчитаны по зоне места.
 */
const day = (about: string) =>
  v.pipe(
    v.string(),
    v.regex(/^\d{4}-\d{2}-\d{2}$/),
    v.description(`${about}, ГГГГ-ММ-ДД по зоне места`),
  );

/** Число шагов за день. */
const steps = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/** Режимы просмотра: шагами подряд, по дням выдачи, сводкой по неделям. */
const VIEWS = ['steps', 'day', 'week'] as const;

/** Неделя примеров: 30.11–06.12.2026, шаги во вторник и в среду. */
const WEEK = {
  from: '2026-11-30',
  to: '2026-12-06',
  days: [
    {
      date: '2026-12-01',
      issued: 5,
      completed: 4,
      credited: 1,
      studyMs: 60 * MINUTE,
    },
    { date: '2026-12-02', issued: 0, completed: 1, credited: 0, studyMs: 0 },
  ],
};

/**
 * «История шагов»: шаги студента от свежего к давнему — когда выдан, когда
 * пройден, сколько времени ушло в занятиях. Три режима: по 10 шагов (по
 * умолчанию), по дням выдачи (день больше 10 шагов делится на части) и сводкой
 * по неделям (по дню недели: выдано, пройдено, время) — ни один не упирается
 * в лимит сообщения. Публична, как прогресс студента: читает любой, кнопок
 * управления нет. Шаги, их порядок и числа отдаёт домен
 * (`GetStudentHistoryUcDef`), экран переворачивает порядок, раскладывает по
 * дням места беседы, суммирует для сводки и подписывает место шага (DOM-18).
 */
export const StudentHistoryScreenDef = ScreenDef.define({
  name: 'studentHistory',
  label: '📜 История шагов',
  description:
    'История шагов студента потока: место шага («Проект · Урок — шаг k/M»), когда выдан и когда пройден, время на шаг; зачтённый синхронизацией помечен, шаг без места — «убран из программы», непройденный — «ещё не пройден». Свежие сверху. Режимы: по 10 шагов (по умолчанию); по дням — шаги, выданные в день, большой день листается частями по 10; по неделям — сводка по дням недели: сколько шагов выдано, пройдено (из них зачтено синхронизацией) и времени в занятиях. Листание — по шагам, дням или неделям; выбранный режим скрыт. История публична: её видят все, кнопок управления нет; последней строкой сказано, что историю шагов видят все в школе. Запись должна быть из потока адреса, иначе — «студент не найден».',
  hint: 'Когда и какие шаги прошёл студент',
  params: v.strictObject({
    streamId: F.uuid('потока записи'),
    studentId: F.uuid('записи студента'),
    view: v.optional(
      v.pipe(
        v.picklist(['day', 'week']),
        v.description(
          'Режим просмотра: по дням или по неделям; нет — по 10 шагов',
        ),
      ),
    ),
    page: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.description(
          'Номер страницы режима, с нуля: десяток шагов, часть дня или неделя; нет — первая',
        ),
      ),
    ),
  }),
  reads: [
    GetStudentHistoryUcDef,
    GetStreamUcDef,
    GetStudentProgressUcDef,
    GetUsersByIdsUcDef,
  ],
  data: v.object({
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    person: v.pipe(
      v.optional(PersonVo),
      v.description('Студент; профиль не найден — поля нет'),
    ),
    steps: v.pipe(
      v.array(
        v.object({
          place: v.optional(
            v.pipe(
              v.string(),
              v.description(
                'Место шага: «Проект · Урок — шаг k/M»; нет — шага больше нет в программе',
              ),
            ),
          ),
          issuedAt: v.pipe(
            v.number(),
            v.description(
              'Когда шаг выдан, мс; оформляет представление по зоне места',
            ),
          ),
          completedAt: v.optional(
            v.pipe(
              v.number(),
              v.description('Когда шаг пройден, мс; нет — ещё не пройден'),
            ),
          ),
          studyMs: v.optional(
            v.pipe(
              v.number(),
              v.description(
                'Время на шаг в занятиях, мс; нет — не пройден, зачтён синхронизацией или пройден вне занятий',
              ),
            ),
          ),
          credited: v.pipe(
            v.boolean(),
            v.description('Шаг зачтён синхронизацией, а не пройден студентом'),
          ),
        }),
      ),
      v.description(
        'Шаги показанной страницы: свежие сверху; в режиме «по неделям» — пусто',
      ),
    ),
    view: v.pipe(v.picklist(VIEWS), v.description('Показанный режим')),
    day: v.optional(
      v.pipe(
        v.object({
          date: day('День выдачи показанных шагов'),
          part: index('Часть дня, с нуля'),
          parts: count('Число частей дня; день больше 10 шагов делится'),
        }),
        v.description('Показанный день; только в режиме «по дням» с шагами'),
      ),
    ),
    week: v.optional(
      v.pipe(
        v.object({
          from: day('Понедельник недели'),
          to: day('Воскресенье недели'),
          days: v.pipe(
            v.array(
              v.object({
                date: day('День недели'),
                issued: steps('Шагов выдано в этот день'),
                completed: steps('Шагов пройдено в этот день, с зачтёнными'),
                credited: steps('Из пройденных — зачтено синхронизацией'),
                studyMs: v.pipe(
                  v.number(),
                  v.minValue(0),
                  v.description(
                    'Время в занятиях на шаги, пройденные в этот день, мс',
                  ),
                ),
              }),
            ),
            v.description(
              'Дни недели, когда шаг выдан или пройден, от понедельника; дней без событий нет',
            ),
          ),
        }),
        v.description(
          'Показанная неделя сводкой; только в режиме «по неделям» с шагами',
        ),
      ),
    ),
    page: index('Фактический номер страницы режима, с нуля'),
    pages: count('Число страниц режима; не меньше одной'),
  }),
  actions: {
    bySteps: {
      label: '📜 По 10 шагов',
      description:
        'Режим «по 10 шагов»: шаги подряд, свежие сверху; скрыто, когда режим уже выбран.',
      hint: 'Смотреть шаги подряд',
    },
    byDay: {
      label: '📅 По дням',
      description:
        'Режим «по дням»: шаги, выданные в один день; скрыто, когда режим уже выбран.',
      hint: 'Смотреть шаги по дням',
    },
    byWeek: {
      label: '🗓️ По неделям',
      description:
        'Режим «по неделям»: сводка недели по дням; скрыто, когда режим уже выбран.',
      hint: 'Смотреть сводку по неделям',
    },
    prev: {
      label: '◀️ Пред.',
      description:
        'Предыдущая страница режима: более свежие шаги, день или неделя.',
      hint: 'Показать более свежее',
    },
    next: {
      label: 'След. ▶️',
      description:
        'Следующая страница режима: более давние шаги, день или неделя.',
      hint: 'Показать более давнее',
    },
    profile: {
      label: '👤 Профиль',
      description:
        'Профиль студента, чью историю смотрят; видна, когда профиль прочитан.',
      hint: 'Посмотреть профиль',
      to: (): readonly AnyScreenDef[] => [ProfileScreenDef],
    },
    toStudent: {
      label: '⬅️ К студенту',
      description: 'Возврат к прогрессу студента.',
      hint: 'Вернуться к прогрессу студента',
      to: (): readonly AnyScreenDef[] => [StudyProgressScreenDef],
    },
  },
  examples: {
    full: {
      label: 'Первая страница',
      description:
        'Пять шагов от свежего к давнему: не пройденный, пройденные, зачтённый синхронизацией.',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        view: 'steps',
        person: PERSON,
        steps: FIRST_PAGE,
        page: 0,
        pages: 1,
      },
    },
    paged: {
      label: 'Вторая страница',
      description:
        'Шагов больше двадцати: вторая страница из трёх, оба листания.',
      params: { streamId: STREAM, studentId: RECORD, page: 1 },
      data: {
        streamTitle: TITLE,
        view: 'steps',
        person: PERSON,
        steps: [
          passed(2, 'Основы JavaScript · Переменные — шаг 2/3'),
          passed(1, 'Основы JavaScript · Переменные — шаг 1/3'),
        ],
        page: 1,
        pages: 3,
      },
    },
    removed: {
      label: 'Шаг убран из программы',
      description:
        'Шага больше нет в программе потока: места нет, время и даты остаются.',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        view: 'steps',
        person: PERSON,
        steps: [
          {
            issuedAt: issued(1),
            completedAt: issued(1) + HOUR,
            studyMs: 20 * MINUTE,
            credited: false,
          },
        ],
        page: 0,
        pages: 1,
      },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиль студента не найден: вместо имени — «Студент».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        view: 'steps',
        steps: [passed(1, 'Основы JavaScript · Переменные — шаг 1/3')],
        page: 0,
        pages: 1,
      },
    },
    temporary: {
      label: 'Временное имя',
      description:
        'Студент ещё не указал имя: показано как есть — «Без имени».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        view: 'steps',
        person: { ...PERSON, name: 'Алия', nameSource: 'default' },
        steps: [passed(1, 'Основы JavaScript · Переменные — шаг 1/3')],
        page: 0,
        pages: 1,
      },
    },
    empty: {
      label: 'Шагов ещё нет',
      description: 'Студенту пока не выдан ни один шаг: только «К студенту».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        view: 'steps',
        person: PERSON,
        steps: [],
        page: 0,
        pages: 1,
      },
    },
    day: {
      label: 'По дням',
      description:
        'Шаги одного дня выдачи: день помещается целиком, листание к соседним дням.',
      params: { streamId: STREAM, studentId: RECORD, view: 'day', page: 1 },
      data: {
        streamTitle: TITLE,
        person: PERSON,
        steps: FIRST_PAGE,
        view: 'day',
        day: { date: '2026-12-01', part: 0, parts: 1 },
        page: 1,
        pages: 4,
      },
    },
    longDay: {
      label: 'Большой день',
      description:
        'В день выдано больше 10 шагов с длинными названиями: первая часть из двух — проверка лимита сообщения мессенджера.',
      params: { streamId: STREAM, studentId: RECORD, view: 'day' },
      data: {
        streamTitle: LONG_TITLE,
        person: PERSON,
        steps: Array.from({ length: 10 }, (_, i) =>
          passed(10 - i, LONG_PLACE(10 - i)),
        ),
        view: 'day',
        day: { date: '2026-12-01', part: 0, parts: 2 },
        page: 0,
        pages: 2,
      },
    },
    week: {
      label: 'По неделям',
      description:
        'Сводка недели: по дням — выдано, пройдено, из них зачтено, время в занятиях.',
      params: { streamId: STREAM, studentId: RECORD, view: 'week' },
      data: {
        streamTitle: TITLE,
        person: PERSON,
        steps: [],
        view: 'week',
        week: WEEK,
        page: 0,
        pages: 3,
      },
    },
  },
});
