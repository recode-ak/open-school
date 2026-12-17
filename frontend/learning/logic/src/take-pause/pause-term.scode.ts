import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { Visible } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  PauseTermScreenDef,
  StudyHubScreenDef,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { type DomainError, type OutputOf, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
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
type Idle = OutputOf<typeof GetStudentIdleUcDef>;

/** Дней в неделе — срок кнопок «Неделя» и «Две недели». */
const WEEK = 7;

/** Подписи готовых сроков: взять паузу и продлить идущую. */
const TERM_LABELS = {
  new: { week: 'Неделя', twoWeeks: 'Две недели' },
  extend: { week: 'Ещё неделя', twoWeeks: 'Ещё две недели' },
} as const;

/** Остаток в отказе «больше остатка». */
const TooLong = v.object({ leftDays: v.number() });

/**
 * Код экрана срока паузы: вид, остаток и дни сроков — чтение простоя записи
 * (`getStudentIdle`, право и правило — у домена), название — `getStream`.
 * Экран только выбирает строки сроков: неделя и две — когда домен дал их
 * день; остаток — когда он меньше двух недель и не неделя или человек просил
 * больше остатка (`over`), и не повторяет готовый срок. Решение — `takePause`;
 * конец, который видел человек (`seenUntil`), — только у идущей паузы (вид
 * «продлить»): без неё домен отказал бы «пауза уже изменилась». Итог — выход
 * с днём конца паузы; ожидаемый отказ — тот же экран, перечитанный.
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
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const idle = await read(
      GetStudentIdleUcDef,
      PauseTermScreenCode.record(params),
    );
    if (!idle.ok) return idle;
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const { pause, next } = idle.value;
    const view = pause.offer;
    const current = view === 'extend' ? pause.current : undefined;
    return ok({
      title: stream.value.title,
      view,
      ...(pause.noneReason === undefined ? {} : { reason: pause.noneReason }),
      ...(current === undefined
        ? {}
        : { lastDay: current.lastDay, until: current.until }),
      left: pause.leftDays,
      term: pause.termDays,
      terms: PauseTermScreenCode.terms(idle.value, params.over === true),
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
   * среди готовых ещё нет. Взять паузу нельзя — строк нет.
   */
  private static terms(idle: Idle, over: boolean): Term[] {
    const { pause, ends } = idle;
    if (pause.offer === 'none' || ends === undefined) return [];
    const labels = TERM_LABELS[pause.offer];
    const terms: Term[] = [];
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

  /** Запись из адреса экрана — вход чтения простоя и «Покинуть учёбу». */
  private static record(params: Params): Params {
    return { streamId: params.streamId, studentId: params.studentId };
  }

  /**
   * Вход `takePause`: конец паузы, который видел человек, — только у идущей
   * (`until` в данных есть только у вида «продлить», см. `load`).
   */
  private static input(params: Params, data: Data, term: string) {
    return {
      ...PauseTermScreenCode.record(params),
      term,
      ...(data.until === undefined ? {} : { seenUntil: data.until }),
    };
  }

  /** Итог: новая пауза или продление — выход с последним днём на хаб записи. */
  private static paused(
    { params }: Step,
    output: { readonly result: 'taken' | 'extended'; readonly lastDay: string },
  ) {
    const exit =
      output.result === 'taken'
        ? PauseTermScreenDef.exits.taken
        : PauseTermScreenDef.exits.extended;
    return exit.with({
      streamId: params.streamId,
      date: PauseTermScreenCode.sentenceEnd(LocalZone.shortDay(output.lastDay)),
      after: '',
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

  /**
   * День в конце фразы: краткий месяц обычно кончается точкой («23 дек.»),
   * но не всякий («27 мая») — точка ставится одна.
   */
  private static sentenceEnd(day: string): string {
    return day.endsWith('.') ? day : `${day}.`;
  }
}
