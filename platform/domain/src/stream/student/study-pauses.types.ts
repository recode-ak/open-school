import { type ErrorOf, F, type Timestamp } from 'dmg-core';
import * as v from 'valibot';
import type { StudentErrors } from './student.errors';
import {
  STUDY_PAUSE_ENDINGS,
  type StudyPause,
  type StudyPauseEnding,
} from './student.state';

/**
 * Почему паузу взять нельзя — то же правило и порядок, что отказы
 * `StudentAr.takePause`: не учится, поток не начался, ждёт итога, идёт
 * занятие, паузы за поток не осталось.
 */
export const PAUSE_NONE_REASONS = [
  'not_studying',
  'not_started',
  'awaits_outcome',
  'session',
  'no_left',
] as const;
export type PauseNoneReason = (typeof PAUSE_NONE_REASONS)[number];

const lastDayField = () =>
  F.string('Последний день паузы по сроку — ГГГГ-ММ-ДД дня школы');

/**
 * Пауза записи в чтениях — одно состояние на `getStudentProgress` и
 * `getStudentIdle`: идущая и последняя кончившаяся, паузы за поток и остаток,
 * можно ли взять паузу (`offer`) и почему нельзя — тем же правилом, что
 * отказы операции. `extend` без `current` — продлевается `last` (кончилась
 * сегодня), `seenUntil` — `last.until`. Есть при любом статусе записи.
 */
export const PauseStateVo = v.pipe(
  v.object({
    current: v.optional(
      v.pipe(
        v.object({
          lastDay: lastDayField(),
          until: F.timestamp(
            'конца паузы: начало дня школы после последнего дня',
          ),
          number: F.int('Номер паузы в потоке, с 1'),
          extensions: F.int('Сколько раз пауза продлена'),
        }),
        v.description('Идущая пауза; нет — не на паузе'),
      ),
    ),
    last: v.optional(
      v.pipe(
        v.object({
          lastDay: lastDayField(),
          until: F.timestamp(
            'конца паузы по сроку: при offer extend без current — seenUntil для продления',
          ),
          endedAt: F.timestamp('конца паузы'),
          endedBy: F.picklist(
            STUDY_PAUSE_ENDINGS,
            'Чем кончилась пауза: сроком, занятием, уходом или итогом модуля',
          ),
        }),
        v.description(
          'Последняя кончившаяся пауза; при offer extend без current — она и продлевается (кончилась сегодня); нет — пауз не кончалось',
        ),
      ),
    ),
    count: F.int('Пауз в потоке'),
    days: F.int('Дней пауз в потоке; идущая — целиком'),
    termDays: F.int(
      'Сколько дней пауз можно за поток — срок без занятий потока',
    ),
    leftDays: F.int('Сколько дней пауз осталось в потоке'),
    offer: F.picklist(
      ['new', 'extend', 'none'],
      'Что можно сейчас: взять новую паузу, продлить идущую или кончившуюся сегодня (сроком или занятием), или ничего',
    ),
    noneReason: v.optional(
      F.picklist(
        PAUSE_NONE_REASONS,
        'Почему паузу взять нельзя: не учится, поток не начался, ждёт итога, идёт занятие, паузы не осталось',
      ),
    ),
  }),
  v.description('Пауза в учёбе: идущая, последняя, счёт и остаток за поток'),
);
export type PauseState = v.InferOutput<typeof PauseStateVo>;

/**
 * Последние дни готовых сроков паузы — тем же правилом, что «Взять паузу»:
 * идущая и кончившаяся сроком сегодня — от её конца, кончившаяся занятием
 * сегодня и новая — от сегодня. Остаток есть всегда, неделя и две недели —
 * если помещаются в остаток; «как было» — если пройдёт.
 */
export const PauseEndsVo = v.pipe(
  v.object({
    week: v.optional(
      F.string('Последний день, если взять неделю — ГГГГ-ММ-ДД дня школы'),
    ),
    twoWeeks: v.optional(
      F.string('Последний день, если взять две недели — ГГГГ-ММ-ДД'),
    ),
    left: F.string('Последний день, если взять весь остаток — ГГГГ-ММ-ДД'),
    asBefore: v.optional(
      F.string(
        'Последний день «как было» — прежний конец паузы, кончившейся занятием сегодня; есть, если «как было» пройдёт',
      ),
    ),
  }),
  v.description(
    'Последние дни готовых сроков паузы; неделя и две — если помещаются в остаток',
  ),
);
export type PauseEnds = v.InferOutput<typeof PauseEndsVo>;

/** Кончившаяся пауза: сама пауза, момент и причина конца. */
export type EndedPause = {
  readonly pause: StudyPause;
  readonly endedAt: Timestamp;
  readonly endedBy: StudyPauseEnding;
};

/**
 * Запрос «Взять паузу»: срок в днях (разобран `StudyTerm`) или «как было» —
 * прежний конец паузы, кончившейся занятием сегодня; конец продлеваемой
 * паузы, который видел человек (`seenUntil`), — не видел паузы — нет.
 */
export type PauseRequest = (
  | { readonly days: number }
  | { readonly asBefore: true }
) & { readonly seenUntil?: Timestamp };

/** Пауза, которую кончило действие студента: её конец по сроку (день — у UC). */
export type PauseEnded = { readonly until: Timestamp };

/** Ответ «Начать занятие»; `pauseEnded` — занятие кончило идущую паузу. */
export type SessionStarted = {
  readonly startedAt: Timestamp;
  readonly reused: boolean;
  readonly pauseEnded?: PauseEnded;
};

/** Ответ «Вернуть занятие»; `pauseEnded` — возврат кончил идущую паузу. */
export type SessionReturned = {
  readonly idleMinutes: number;
  readonly pauseEnded?: PauseEnded;
};

/** Что сообщено ментору при взятии паузы: ничего, впервые, сдвиг конца. */
export type PauseMentorTold = 'none' | 'first' | 'moved';

/**
 * Пауза глазами ментора на экране срока: с какого последнего дня паузы ему
 * придёт сообщение (не раньше сегодня) и какой день ему уже сообщён.
 */
export type PauseMentorDays = {
  readonly mentorFromLastDay: string;
  readonly mentorToldLastDay?: string;
};

/**
 * Итог «Взять паузу»: новая или продлённая, конец и последний день, что
 * сообщено ментору; были предупреждения о записи — даты цепочки, если не
 * вернётся к концу паузы.
 */
export type PauseTaken = {
  readonly result: 'taken' | 'extended';
  readonly mentor: PauseMentorTold;
  readonly until: Timestamp;
  readonly lastDay: string;
  readonly lapseAfter?: {
    readonly warnAt: Timestamp;
    readonly recordAt: Timestamp;
  };
};

/** Отказы «Взять паузу». */
export type PauseRefusal =
  | ErrorOf<typeof StudentErrors.NOT_STUDYING>
  | ErrorOf<typeof StudentErrors.STREAM_NOT_STARTED>
  | ErrorOf<typeof StudentErrors.AWAITS_OUTCOME>
  | ErrorOf<typeof StudentErrors.SESSION_RUNNING>
  | ErrorOf<typeof StudentErrors.PAUSE_CHANGED>
  | ErrorOf<typeof StudentErrors.PAUSE_TOO_LONG>;
