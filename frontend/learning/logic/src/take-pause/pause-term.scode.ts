import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  type PauseState,
  StudentErrors,
  type TakePauseUcDef,
} from '@o-scl/domain/stream/contract';
import { Visible } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  PAUSE_TERM_TEXTS,
  PauseTermScreenDef,
  StudyHubScreenDef,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { type DomainError, type OutputOf, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  DefText,
  type LoadContext,
  ScreenCode,
  type StepContext,
} from 'dmg-ui';
import * as v from 'valibot';

type Screen = typeof PauseTermScreenDef;
type Data = DataOf<Screen>;
type Term = Data['terms'][number];
type Params = { readonly streamId: string; readonly studentId: string };
type Step = StepContext<Screen, unknown>;
/** Шаг решения сроком: вход — срок строки или свой (`asBefore` — «как было»). */
type TermStep = StepContext<Screen, { readonly term: string }>;
type Idle = OutputOf<typeof GetStudentIdleUcDef>;
type TakePaused = OutputOf<typeof TakePauseUcDef>;

/** Дней в неделе — срок кнопок «Неделя» и «Две недели». */
const WEEK = 7;

/** Подписи готовых сроков: от сегодня (взять, после занятия) и встык (продлить). */
const TERM_LABELS = {
  new: { week: 'Неделя', twoWeeks: 'Две недели' },
  extend: { week: 'Ещё неделя', twoWeeks: 'Ещё две недели' },
} as const;

/** Ключ строки «как было» — он же срок во вход `takePause`. */
const AS_BEFORE = 'asBefore';

/** Остаток в отказе «больше остатка». */
const TooLong = v.object({ leftDays: v.number() });

/**
 * Код экрана срока паузы: вид, остаток и дни сроков — чтение простоя записи
 * (`getStudentIdle`, право и правило — у домена), название — `getStream`.
 * Экран только выбирает строки сроков: неделя и две — когда домен дал их
 * день; остаток — когда он меньше двух недель и не неделя или человек просил
 * больше остатка (`over`), и не повторяет готовый срок. Решение — `takePause`;
 * конец, который видел человек (`seenUntil`), — только у продлеваемой паузы
 * (вид «продлить»: идёт или кончилась сегодня): без него домен отказал бы
 * «пауза уже изменилась». Кончилась занятием — строка «как было» и сроки от
 * сегодня. У взятия — счёт простоя для строк последствий; у взятия и
 * продления — дни ментора из чтения. Итог — выход по случаю (взял, продлил,
 * «как было», со строкой ментора, с «📅» после предупреждения); ожидаемый
 * отказ — тот же экран, перечитанный.
 *
 * @see ./pause-term.scode.test.ts
 */
export class PauseTermScreenCode extends ScreenCode<Screen> {
  override readonly actions: ActionSteps<Screen> = {
    term: {
      command: ({ params, data, input }) =>
        PauseTermScreenCode.input(params, data, input.term),
      done: PauseTermScreenCode.paused,
      caught: PauseTermScreenCode.refused,
    },
    write: {
      command: ({ params, data, input }) =>
        PauseTermScreenCode.input(params, data, input.term),
      done: PauseTermScreenCode.paused,
      caught: PauseTermScreenCode.refused,
    },
    study: {
      done: ({ params, data }) => {
        const next = data.next;
        if (next === undefined) {
          throw new Error('pauseTerm: «К учёбе» без текущего шага');
        }
        return StudyStepScreenDef.at({ streamId: params.streamId, ...next });
      },
    },
    drop: {
      command: ({ params }) => PauseTermScreenCode.record(params),
      done: ({ params, data }) =>
        PauseTermScreenDef.exits.left.with({
          streamId: params.streamId,
          title: data.title,
        }),
      caught: ({ params }) => PauseTermScreenDef.at(params),
    },
    toStudy: {
      done: ({ params }) => StudyHubScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    term: ({ data }) => Visible.when(data.view !== 'none'),
    write: ({ data }) => Visible.when(data.view !== 'none'),
    study: ({ data }) =>
      Visible.when(data.reason === 'no_left' && data.next !== undefined),
    drop: ({ data }) => Visible.when(data.reason === 'no_left'),
    toStudy: ({ data }) => Visible.when(data.view === 'none'),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const idle = await read(
      GetStudentIdleUcDef,
      PauseTermScreenCode.record(params),
    );
    if (!idle.ok) return idle;
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const { pause, next, mentorFromLastDay, mentorToldLastDay } = idle.value;
    const view = pause.offer;
    const mentorKnows = idle.value.mentorNoticedAt !== undefined;
    const extendable = PauseTermScreenCode.extendable(pause);
    return ok({
      title: stream.value.title,
      view,
      ...(pause.noneReason === undefined ? {} : { reason: pause.noneReason }),
      ...(extendable ?? {}),
      ...(view === 'new'
        ? PauseTermScreenCode.counted(idle.value, context.timeZone)
        : {}),
      ...(mentorFromLastDay === undefined ? {} : { mentorFromLastDay }),
      ...(view === 'new' && mentorKnows ? { mentorKnows } : {}),
      ...(mentorToldLastDay === undefined ? {} : { mentorToldLastDay }),
      left: pause.leftDays,
      term: pause.termDays,
      terms: PauseTermScreenCode.terms(
        idle.value,
        params.over === true,
        extendable?.ended === 'study',
      ),
      ...(next === undefined
        ? {}
        : {
            next: {
              projectId: next.projectId,
              lessonId: next.lessonId,
              stepId: next.stepId,
            },
          }),
    });
  }

  /**
   * Строки сроков: неделя и две недели — по дням домена; остаток — когда он
   * меньше двух недель или человек просил больше остатка, если такого срока
   * среди готовых ещё нет. Взять паузу нельзя — строк нет. `studied` —
   * продлевается пауза, кончившаяся занятием (`extendable`): сроки от
   * сегодня, подписи взятия — «ещё» не к месту.
   */
  private static terms(idle: Idle, over: boolean, studied: boolean): Term[] {
    const { pause, ends } = idle;
    if (pause.offer === 'none' || ends === undefined) return [];
    const fromToday = pause.offer === 'new' || studied;
    const labels = TERM_LABELS[fromToday ? 'new' : 'extend'];
    const terms: Term[] = [];
    if (ends.asBefore !== undefined) {
      terms.push({
        key: AS_BEFORE,
        label: DefText.fill(PAUSE_TERM_TEXTS.asBefore, {
          date: LocalZone.shortDay(ends.asBefore),
        }),
        kind: 'asBefore',
        lastDay: ends.asBefore,
      });
    }
    if (ends.week !== undefined) {
      terms.push({
        key: `${WEEK}d`,
        label: labels.week,
        kind: 'week',
        lastDay: ends.week,
      });
    }
    if (ends.twoWeeks !== undefined) {
      terms.push({
        key: `${2 * WEEK}d`,
        label: labels.twoWeeks,
        kind: 'twoWeeks',
        lastDay: ends.twoWeeks,
      });
    }
    const left = pause.leftDays;
    const key = `${left}d`;
    if ((over || left < 2 * WEEK) && !terms.some((term) => term.key === key)) {
      terms.push({
        key,
        label: `Остаток — ${left} дн.`,
        kind: 'left',
        lastDay: ends.left,
      });
    }
    return terms;
  }

  /**
   * Продлеваемая пауза вида «продлить»: идущая, иначе последняя — она
   * кончилась сегодня (сроком или занятием, правило домена в `offer`). Её
   * конец — `seenUntil` решения.
   */
  private static extendable(
    pause: PauseState,
  ): Pick<Data, 'ended' | 'lastDay' | 'until'> | undefined {
    if (pause.offer !== 'extend') return undefined;
    const { current, last } = pause;
    if (current !== undefined) {
      return { lastDay: current.lastDay, until: current.until };
    }
    if (last === undefined) return undefined;
    const ended = last.endedBy === 'study' ? 'study' : 'term';
    return { ended, lastDay: last.lastDay, until: last.until };
  }

  /**
   * Счёт простоя для вида «взять» (строки последствий SC-1, SC-4): прошлая
   * пауза в этом простое, дни в счёте (без пауз — домен), день
   * предупреждения по зоне человека, если оно было. Дни называем, когда
   * студенту уже пришло «Учёба стоит» (`studentNoticedAt`), была пауза в
   * простое или предупреждение: иначе пауза заранее, считать дни рано.
   */
  private static counted(
    idle: Idle,
    timeZone: string,
  ): Pick<Data, 'before' | 'days' | 'warnedDay'> {
    const { pauseInIdleLastDay, days, lapse, studentNoticedAt } = idle;
    const named =
      studentNoticedAt !== undefined ||
      pauseInIdleLastDay !== undefined ||
      lapse?.warned === true;
    return {
      ...(pauseInIdleLastDay === undefined
        ? {}
        : { before: pauseInIdleLastDay }),
      ...(days > 0 && named ? { days } : {}),
      ...(lapse?.warned === true
        ? { warnedDay: LocalZone.of(timeZone).dayOf(lapse.warnAt) }
        : {}),
    };
  }

  /** Запись из адреса экрана — вход чтения простоя и «Покинуть учёбу». */
  private static record(params: Params): Params {
    return { streamId: params.streamId, studentId: params.studentId };
  }

  /**
   * Вход `takePause`: конец паузы, который видел человек, — только у
   * продлеваемой (`until` в данных есть только у вида «продлить», см. `load`).
   */
  private static input(params: Params, data: Data, term: string) {
    return {
      ...PauseTermScreenCode.record(params),
      term,
      ...(data.until === undefined ? {} : { seenUntil: data.until }),
    };
  }

  /**
   * Итог — выход по случаю, тексты у Def: новая пауза, продление или «как
   * было» (срок входа `asBefore`); ментору сообщат (`mentor` — `first`,
   * `moved`) — выход со строкой ментора, у «как было» её нет (дата прежняя,
   * SC-7); было предупреждение (`lapseAfter`, К1) — выход со строкой «📅» и
   * датами цепочки по зоне человека.
   */
  private static paused(
    { params, input, context }: TermStep,
    output: TakePaused,
  ) {
    const { exits } = PauseTermScreenDef;
    const date = LocalZone.sentenceEnd(LocalZone.shortDay(output.lastDay));
    const kind =
      input.term === AS_BEFORE
        ? 'again'
        : output.result === 'taken'
          ? 'taken'
          : 'extended';
    const told = output.mentor !== 'none';
    const { lapseAfter } = output;
    if (lapseAfter === undefined) {
      const exit = told && kind !== 'again' ? (`${kind}Told` as const) : kind;
      return exits[exit].with({ streamId: params.streamId, date, none: '' });
    }
    const zone = LocalZone.of(context.timeZone);
    const exit =
      told && kind !== 'again'
        ? (`${kind}WarnedTold` as const)
        : (`${kind}Warned` as const);
    return exits[exit].with({
      streamId: params.streamId,
      date,
      warnAt: zone.formatShortDate(lapseAfter.warnAt),
      recordAt: zone.formatShortDate(lapseAfter.recordAt),
    });
  }

  /**
   * Ожидаемый отказ: больше остатка — экран с кнопкой остатка и заметкой;
   * пауза изменилась — свежий вид с заметкой; прочее — свежий вид.
   */
  private static refused({ params }: Step, error: DomainError) {
    const { notes } = PauseTermScreenDef;
    if (error.code === StudentErrors.PAUSE_TOO_LONG.code) {
      return {
        to: PauseTermScreenDef.at({ ...params, over: true }),
        note: notes.tooLong.with({
          leftDays: v.parse(TooLong, error.payload).leftDays,
        }),
      };
    }
    if (error.code === StudentErrors.PAUSE_CHANGED.code) {
      return { to: PauseTermScreenDef.at(params), note: notes.changed.with() };
    }
    return PauseTermScreenDef.at(params);
  }
}
