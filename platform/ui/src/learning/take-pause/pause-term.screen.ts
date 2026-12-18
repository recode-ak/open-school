import {
  DropStudentUcDef,
  GetStreamUcDef,
  GetStudentIdleUcDef,
  type PauseState,
  PauseTermVo,
  StudentErrors,
  TakePauseUcDef,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  DROP_STUDY_AFTER,
  DROP_STUDY_CONFIRM,
} from '../../streams/shared/idle-data';
import { SchoolDayField as Day } from '../../streams/shared/school-day-data';
import { TERM_TEXTS } from '../../streams/shared/term-data';
import { PAUSE_TERM_TEXTS } from '../shared/pause-data';
import { StudyHubScreenDef } from '../shared/study-hub.screen';
import { StudyStepScreenDef } from '../shared/study-step.screen';

/** Почему паузу взять нельзя — причины чтения `pause.noneReason`. */
const NONE_REASONS = [
  'not_studying',
  'not_started',
  'awaits_outcome',
  'session',
  'no_left',
] as const satisfies readonly NonNullable<PauseState['noneReason']>[];

/** Срок принят: та же проверка, что у входа `takePause`, не своя копия. */
const pauseTerm = (text: string): boolean =>
  v.safeParse(PauseTermVo, text).success;

/** Готовый срок строкой: ключ — срок во вход, подпись — кнопка, день — «📅». */
const TermRow = v.pipe(
  v.object({
    key: v.pipe(
      v.string(),
      v.description('Срок во вход `takePause`: `7d` или `asBefore`'),
    ),
    label: v.pipe(v.string(), v.description('Подпись кнопки срока')),
    kind: v.pipe(
      v.picklist(['week', 'twoWeeks', 'left', 'asBefore']),
      v.description(
        'Какой это срок: неделя, две недели, весь остаток или «как было» — прежний конец паузы, кончившейся занятием',
      ),
    ),
    lastDay: Day('Последний день паузы с этим сроком'),
  }),
  v.description('Готовый срок паузы'),
);

/** Дата выхода в конце фразы: «23 дек.», «27 мая.». */
const ExitDate = v.pipe(
  v.string(),
  v.description(
    'Последний день паузы с точкой конца фразы: «23 дек.», «27 мая.»',
  ),
);

/**
 * Пустая вторая строка итога: выход без неё платформа не выражает —
 * `description` обязателен, пустой ловит UI-13 (обход — запись долга кода,
 * признак `{none}`). Схема держит, что здесь только пусто: человеческого
 * текста в коде нет.
 */
const NONE = '{none}';
const NoSecondLine = v.pipe(
  v.literal(''),
  v.description('Второй строки итога нет — всегда пусто'),
);

/** День цепочки после паузы по зоне человека: «31 дек.». */
const ChainDate = (what: string) =>
  v.pipe(
    v.string(),
    v.description(
      `День ${what} по зоне человека, если не вернётся к концу паузы`,
    ),
  );

/** Данные итога со строкой «📅»: даты предупреждения и записи после паузы (К1). */
const WarnedExit = v.object({
  streamId: F.uuid('потока записи — хаб после итога'),
  date: v.pipe(
    v.string(),
    v.description('Последний день паузы с точкой конца фразы'),
  ),
  warnAt: ChainDate('нового предупреждения'),
  recordAt: ChainDate('записи «перестал учиться»'),
});

/** Строка «📅» итога после предупреждения: цепочка придёт заново после паузы. */
const AFTER_WARNING =
  '📅 Если и после паузы учёба будет стоять: {warnAt} — предупреждение, {recordAt} — запишем, что ты перестал учиться.';

/**
 * Итог, о котором узнает ментор (`takePause.mentor` — `first`/`moved`):
 * первой строкой, после дня паузы (SC-1 шаг 2, SC-7 шаг 2).
 */
const MENTOR_TOLD = ' Ментор получит сообщение.';

/** Поток записи — адрес хаба после итога. */
const ExitStream = F.uuid('потока записи — хаб после итога');

/** Адрес примеров: запись студента в потоке. */
const PARAMS = {
  streamId: '00000000-0000-4000-8000-0000000b0001',
  studentId: '00000000-0000-4000-8000-0000000e1001',
};

/** Название потока примеров. */
const TITLE = 'Fullstack JavaScript — осень';

/** Текущий шаг примеров — «▶️ К учёбе» при «паузы не осталось». */
const NEXT = {
  projectId: '00000000-0000-4000-8000-000000f10001',
  lessonId: '00000000-0000-4000-8000-000000f20002',
  stepId: '00000000-0000-4000-8000-000000f30004',
};

/** Сроки примера «взять» от 17 дек.: неделя и две недели. */
const NEW_TERMS = [
  { key: '7d', label: 'Неделя', kind: 'week', lastDay: '2026-12-23' },
  { key: '14d', label: 'Две недели', kind: 'twoWeeks', lastDay: '2026-12-30' },
] as const;

/**
 * Экран срока паузы — один на все входы: студент берёт паузу на неделю, две
 * недели, остаток или свой срок сообщением; на паузе, в день после неё и в
 * день, когда её кончило занятие, тот же экран продлевает.
 * Вид, остаток и дни сроков — чтение `getStudentIdle` (правило у домена).
 */
export const PauseTermScreenDef = ScreenDef.define({
  name: 'pauseTerm',
  label: '⏸ Пауза',
  description:
    'Студент берёт паузу в учёбе или продлевает идущую или кончившуюся сегодня. Вид — по чтению `getStudentIdle` (`pause.offer`): взять — что даёт пауза, остаток в потоке, дни готовых сроков, свой срок сообщением (`5d`, `2w`, от 1d до остатка); продлить (на паузе, в день после неё, в день, когда её кончило занятие): нынешний или прошлый последний день, «Ещё неделя», «Ещё две недели» встык, а после занятия — «Как было — по …» и сроки от сегодня; у взятия — с какого дня паузы ментор получит сообщение, дни без занятий в счёте, прошлая пауза этого простоя и предупреждение, если были; у продления (кроме кончившейся занятием) — что ментор получит сообщение с новой датой или с какого дня получит; нельзя — строка причины: идёт занятие, программа пройдена, поток не начался, учёба закончилась; паузы не осталось — «▶️ К учёбе» и «🚪 Покинуть учёбу». Готовые сроки: неделя и две недели — когда помещаются в остаток, «Остаток — N дн.» — когда он меньше двух недель и не неделя или человек просил больше остатка. Решение — `takePause` (продление — с концом, который видел человек); итог — заметка над хабом записи: взял, продлил или «снова на паузе», ментору сообщат — «Ментор получит сообщение.», после предупреждения — со строкой «📅» дат цепочки после паузы. Больше остатка — тот же экран с заметкой и кнопкой остатка; пауза уже изменилась — свежий вид с заметкой; прочий ожидаемый отказ — свежий вид.',
  hint: 'Скажи, на сколько тебя не будет: пока пауза идёт, не пишем, что учёба стоит',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
    over: v.optional(
      v.pipe(
        v.literal(true),
        v.description(
          'Человек просил срок больше остатка: кнопка остатка — при любом остатке',
        ),
      ),
    ),
  }),
  reads: [GetStudentIdleUcDef, GetStreamUcDef],
  data: v.object({
    title: v.pipe(v.string(), v.description('Название потока')),
    view: v.pipe(
      v.picklist(['new', 'extend', 'none']),
      v.description(
        'Вид экрана: взять паузу, продлить идущую или кончившуюся сегодня, или паузу взять нельзя',
      ),
    ),
    reason: v.optional(
      v.pipe(
        v.picklist(NONE_REASONS),
        v.description('Почему паузу взять нельзя — у вида `none`'),
      ),
    ),
    ended: v.optional(
      v.pipe(
        v.picklist(['term', 'study']),
        v.description(
          'Вид «продлить» без идущей паузы: она кончилась сегодня сроком (день после) или занятием',
        ),
      ),
    ),
    lastDay: v.optional(
      Day('Последний день продлеваемой паузы (идёт или кончилась сегодня)'),
    ),
    until: v.optional(
      F.timestamp(
        'конца продлеваемой паузы, который видит человек: `seenUntil`',
      ),
    ),
    before: v.optional(
      Day(
        'Последний день прошлой паузы в этом простое — у вида «взять»: «Пауза была по …»',
      ),
    ),
    days: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(1),
        v.description(
          'Дней без занятий в счёте, без дней паузы — у вида «взять», если они есть и их уже считали: студенту пришло «Учёба стоит» в этот простой, была пауза в нём или предупреждение о записи',
        ),
      ),
    ),
    warnedDay: v.optional(
      Day(
        'День предупреждения о записи «перестал учиться» в этом простое — у вида «взять»',
      ),
    ),
    mentorFromLastDay: v.optional(
      Day(
        'С какого последнего дня паузы ментор получит сообщение (не раньше сегодня) — у видов «взять» и «продлить»',
      ),
    ),
    mentorKnows: v.optional(
      v.pipe(
        v.literal(true),
        v.description(
          'Ментору уже сообщено о нынешнем простое — сообщение о паузе придёт при любом сроке; у вида «взять»',
        ),
      ),
    ),
    mentorToldLastDay: v.optional(
      Day(
        'Последний день продлеваемой паузы, уже сообщённый ментору: сдвиг ему придёт сообщением с новой датой',
      ),
    ),
    left: v.pipe(
      v.number(),
      v.integer(),
      v.description('Сколько дней паузы осталось в потоке'),
    ),
    term: v.pipe(
      v.number(),
      v.integer(),
      v.description('Сколько дней паузы можно за поток'),
    ),
    terms: v.pipe(
      v.array(TermRow),
      v.description('Готовые сроки кнопками; нельзя взять паузу — пусто'),
    ),
    next: v.optional(
      v.pipe(
        v.object({
          projectId: F.uuid('проекта шага'),
          lessonId: F.uuid('урока шага'),
          stepId: F.uuid('шага'),
        }),
        v.description('Текущий шаг — «▶️ К учёбе»; нет — кнопки нет'),
      ),
    ),
  }),
  actions: {
    term: {
      label: 'Срок паузы',
      description:
        'Берёт или продлевает паузу готовым сроком строки (`takePause`): неделя, две недели, остаток или «как было» — прежний конец паузы, кончившейся занятием сегодня.',
      hint: 'Выбери, на сколько уходишь на паузу',
      uc: TakePauseUcDef,
      input: v.object({
        term: F.string('Срок паузы: 7d, 14d или asBefore — «как было»'),
      }),
      row: { list: 'terms', key: 'key', label: 'label' },
    },
    write: {
      label: '✍️ Свой срок',
      description:
        'Студент пишет свой срок сообщением: `5d` (дни) или `2w` (недели), от 1d до остатка; не по формату — замечание над видом экрана, ввод ждёт снова; больше остатка — отказ домена.',
      hint: 'Напиши срок: 5d — пять дней, 2w — две недели',
      uc: TakePauseUcDef,
      input: v.object({
        term: v.pipe(
          // Описание и подпись — до преобразования: после него JSON Schema
          // графа их не видит. Формат срока говорят экран и отказ проверки.
          F.meaning(
            v.pipe(
              v.string(),
              v.description('Срок паузы: 5d — пять дней, 2w — две недели'),
            ),
            { label: 'Срок паузы', example: '10d' },
          ),
          v.transform((text) => text.trim()),
          v.check(pauseTerm, TERM_TEXTS.badFormat),
        ),
      }),
    },
    study: {
      label: '▶️ К учёбе',
      description:
        'Паузы не осталось: шаг занятия текущего шага (сторис `resumeStudy`).',
      hint: 'Вернуться к учёбе с того шага, где остановился',
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    drop: {
      label: '🚪 Покинуть учёбу',
      description:
        'Паузы не осталось: студент сам покидает учёбу в потоке (`dropStudent`) — то же подтверждение и итог, что у дела «Учёба стоит».',
      hint: 'Выйти из потока — прогресс останется',
      uc: DropStudentUcDef,
      confirm: DROP_STUDY_CONFIRM,
    },
    toStudy: {
      label: '🎓 Моя учёба',
      description: 'Хаб учёбы записи — когда паузу взять нельзя.',
      hint: 'К своей учёбе в этом потоке',
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
  },
  primary: 'write',
  catches: [
    StudentErrors.PAUSE_TOO_LONG,
    StudentErrors.PAUSE_CHANGED,
    StudentErrors.SESSION_RUNNING,
    StudentErrors.NOT_STUDYING,
    StudentErrors.STREAM_NOT_STARTED,
    StudentErrors.AWAITS_OUTCOME,
  ],
  notes: {
    tooLong: {
      label: PAUSE_TERM_TEXTS.tooLong,
      description:
        'Срок больше остатка паузы в потоке: тот же экран, кнопка остатка — при любом остатке.',
      data: v.object({
        leftDays: v.pipe(
          v.number(),
          v.integer(),
          v.description('Сколько дней паузы осталось в потоке'),
        ),
      }),
    },
    changed: {
      label: PAUSE_TERM_TEXTS.changed,
      description:
        'Пауза изменилась после того, как человек открыл экран (двойное нажатие, старый экран): свежий вид.',
    },
  },
  exits: {
    taken: {
      label: '⏸ Ты на паузе по {date}',
      description: NONE,
      data: v.object({
        streamId: ExitStream,
        date: ExitDate,
        none: NoSecondLine,
      }),
    },
    takenWarned: {
      label: '⏸ Ты на паузе по {date}',
      description: AFTER_WARNING,
      data: WarnedExit,
    },
    takenTold: {
      label: `⏸ Ты на паузе по {date}${MENTOR_TOLD}`,
      description: NONE,
      data: v.object({
        streamId: ExitStream,
        date: ExitDate,
        none: NoSecondLine,
      }),
    },
    takenWarnedTold: {
      label: `⏸ Ты на паузе по {date}${MENTOR_TOLD}`,
      description: AFTER_WARNING,
      data: WarnedExit,
    },
    extended: {
      label: '⏸ Пауза продлена: по {date}',
      description: NONE,
      data: v.object({
        streamId: ExitStream,
        date: ExitDate,
        none: NoSecondLine,
      }),
    },
    extendedWarned: {
      label: '⏸ Пауза продлена: по {date}',
      description: AFTER_WARNING,
      data: WarnedExit,
    },
    extendedTold: {
      label: `⏸ Пауза продлена: по {date}${MENTOR_TOLD}`,
      description: NONE,
      data: v.object({
        streamId: ExitStream,
        date: ExitDate,
        none: NoSecondLine,
      }),
    },
    extendedWarnedTold: {
      label: `⏸ Пауза продлена: по {date}${MENTOR_TOLD}`,
      description: AFTER_WARNING,
      data: WarnedExit,
    },
    again: {
      label: '⏸ Ты снова на паузе по {date}',
      description: NONE,
      data: v.object({
        streamId: ExitStream,
        date: ExitDate,
        none: NoSecondLine,
      }),
    },
    againWarned: {
      label: '⏸ Ты снова на паузе по {date}',
      description: AFTER_WARNING,
      data: WarnedExit,
    },
    left: {
      label: '🚪 Ты покинул учёбу в потоке «{title}».',
      description: DROP_STUDY_AFTER,
      data: v.object({
        streamId: ExitStream,
        title: v.pipe(v.string(), v.description('Название потока')),
      }),
    },
  },
  examples: {
    open: {
      label: 'Взять паузу',
      description:
        'Пауза не идёт, остаток 30 дн.: что даёт пауза, «Неделя», «Две недели» и свой срок.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'new',
        mentorFromLastDay: '2026-12-25',
        left: 30,
        term: 30,
        terms: [...NEW_TERMS],
      },
    },
    short: {
      label: 'Остаток меньше двух недель',
      description:
        'Остаток 9 дн.: «Две недели» скрыта, вместо неё «Остаток — 9 дн.».',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'new',
        mentorFromLastDay: '2026-12-25',
        left: 9,
        term: 30,
        terms: [
          NEW_TERMS[0],
          {
            key: '9d',
            label: 'Остаток — 9 дн.',
            kind: 'left',
            lastDay: '2026-12-25',
          },
        ],
      },
    },
    over: {
      label: 'Просил больше остатка',
      description:
        'После отказа «такой срок не подходит» при остатке 18 дн.: кнопка остатка рядом с неделей и двумя.',
      params: { ...PARAMS, over: true },
      data: {
        title: TITLE,
        view: 'new',
        mentorFromLastDay: '2026-12-25',
        left: 18,
        term: 30,
        terms: [
          ...NEW_TERMS,
          {
            key: '18d',
            label: 'Остаток — 18 дн.',
            kind: 'left',
            lastDay: '2027-01-03',
          },
        ],
      },
    },
    extend: {
      label: 'Продлить паузу',
      description:
        'Пауза идёт по 23 дек., остаток 23 дн.: «Ещё неделя», «Ещё две недели» от конца паузы.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'extend',
        lastDay: '2026-12-23',
        until: Date.UTC(2026, 11, 23, 19),
        mentorFromLastDay: '2026-12-17',
        mentorToldLastDay: '2026-12-23',
        left: 23,
        term: 30,
        terms: [
          {
            key: '7d',
            label: 'Ещё неделя',
            kind: 'week',
            lastDay: '2026-12-30',
          },
          {
            key: '14d',
            label: 'Ещё две недели',
            kind: 'twoWeeks',
            lastDay: '2027-01-06',
          },
        ],
      },
    },
    openMay: {
      label: 'Взять паузу в мае',
      description:
        'Как «Взять паузу», дни без точки сокращения: с какого дня паузы узнает ментор — внутри фразы.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'new',
        mentorFromLastDay: '2027-05-27',
        left: 30,
        term: 30,
        terms: [
          { key: '7d', label: 'Неделя', kind: 'week', lastDay: '2027-05-25' },
          {
            key: '14d',
            label: 'Две недели',
            kind: 'twoWeeks',
            lastDay: '2027-06-01',
          },
        ],
      },
    },
    extendQuiet: {
      label: 'Продлить короткую паузу',
      description:
        'Пауза по 20 мая ментору не сообщалась: с какого дня продления он получит сообщение; дни без точки сокращения.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'extend',
        lastDay: '2027-05-20',
        until: Date.UTC(2027, 4, 20, 19),
        mentorFromLastDay: '2027-05-25',
        left: 27,
        term: 30,
        terms: [
          {
            key: '7d',
            label: 'Ещё неделя',
            kind: 'week',
            lastDay: '2027-05-27',
          },
          {
            key: '14d',
            label: 'Ещё две недели',
            kind: 'twoWeeks',
            lastDay: '2027-06-03',
          },
        ],
      },
    },
    dayAfter: {
      label: 'День после паузы',
      description:
        'Пауза по 23 дек. кончилась сроком, сегодня 24 дек.: продлить встык — «Ещё неделя», «Ещё две недели» от прежнего конца.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'extend',
        ended: 'term',
        lastDay: '2026-12-23',
        until: Date.UTC(2026, 11, 23, 19),
        mentorFromLastDay: '2026-12-26',
        left: 23,
        term: 30,
        terms: [
          {
            key: '7d',
            label: 'Ещё неделя',
            kind: 'week',
            lastDay: '2026-12-30',
          },
          {
            key: '14d',
            label: 'Ещё две недели',
            kind: 'twoWeeks',
            lastDay: '2027-01-06',
          },
        ],
      },
    },
    studied: {
      label: 'Паузу кончило занятие',
      description:
        'Пауза по 30 дек. кончилась занятием сегодня, 19 дек.: «Как было — по 30 дек.» и сроки от сегодня.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'extend',
        ended: 'study',
        lastDay: '2026-12-30',
        until: Date.UTC(2026, 11, 30, 19),
        left: 23,
        term: 30,
        terms: [
          {
            key: 'asBefore',
            label: 'Как было — по 30 дек.',
            kind: 'asBefore',
            lastDay: '2026-12-30',
          },
          { key: '7d', label: 'Неделя', kind: 'week', lastDay: '2026-12-25' },
          {
            key: '14d',
            label: 'Две недели',
            kind: 'twoWeeks',
            lastDay: '2027-01-01',
          },
        ],
      },
    },
    idleDays: {
      label: 'Были дни без занятий',
      description:
        'Взять паузу на 4-й день без занятий: строка, что 3 дня остаются в счёте и к чему ведёт счёт.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'new',
        days: 3,
        mentorFromLastDay: '2026-12-24',
        left: 30,
        term: 30,
        terms: [...NEW_TERMS],
      },
    },
    afterPause: {
      label: 'Новая пауза после прошлой',
      description:
        'В этом простое уже была пауза по 10 дек., день после прошёл: «Пауза была по …», дни до неё и после остаются в счёте.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'new',
        before: '2026-12-10',
        days: 5,
        mentorFromLastDay: '2026-12-19',
        left: 23,
        term: 30,
        terms: [...NEW_TERMS],
      },
    },
    afterPauseWarned: {
      label: 'Новая пауза после прошлой и предупреждения',
      description:
        'В этом простое уже была пауза по 10 дек., после неё пришло предупреждение 20 дек.: «Пауза была по …», дни до и после коротко и строка — что будет после паузы; ментору о простое уже сообщено (через 2 дня после той паузы) — сообщение о паузе придёт при любом сроке.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'new',
        before: '2026-12-10',
        days: 30,
        warnedDay: '2026-12-20',
        mentorFromLastDay: '2026-12-21',
        mentorKnows: true,
        left: 23,
        term: 30,
        terms: [...NEW_TERMS],
      },
    },
    warned: {
      label: 'После предупреждения',
      description:
        'Предупреждение о записи уже было 17 дек.: дни в счёте коротко и строка — что будет после паузы.',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'new',
        days: 30,
        warnedDay: '2026-12-17',
        mentorFromLastDay: '2026-12-19',
        mentorKnows: true,
        left: 30,
        term: 30,
        terms: [...NEW_TERMS],
      },
    },
    noLeft: {
      label: 'Паузы не осталось',
      description:
        'Все дни паузы в потоке использованы: «▶️ К учёбе», «🚪 Покинуть учёбу», «🎓 Моя учёба».',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'none',
        reason: 'no_left',
        left: 0,
        term: 30,
        terms: [],
        next: NEXT,
      },
    },
    session: {
      label: 'Идёт занятие',
      description:
        'Паузу можно взять, когда занятие завершено: строка и «🎓 Моя учёба».',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'none',
        reason: 'session',
        left: 30,
        term: 30,
        terms: [],
        next: NEXT,
      },
    },
    awaitsOutcome: {
      label: 'Программа пройдена',
      description: 'Пауза не нужна — ждёт итога: строка и «🎓 Моя учёба».',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'none',
        reason: 'awaits_outcome',
        left: 30,
        term: 30,
        terms: [],
      },
    },
    notStarted: {
      label: 'Поток не начался',
      description:
        'Пауза не нужна — до старта о простое не пишут: строка и «🎓 Моя учёба».',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'none',
        reason: 'not_started',
        left: 30,
        term: 30,
        terms: [],
      },
    },
    notStudying: {
      label: 'Учёба закончилась',
      description:
        'Пауза не нужна — запись ушла или с итогом: строка и «🎓 Моя учёба».',
      params: PARAMS,
      data: {
        title: TITLE,
        view: 'none',
        reason: 'not_studying',
        left: 30,
        term: 30,
        terms: [],
      },
    },
  },
});
