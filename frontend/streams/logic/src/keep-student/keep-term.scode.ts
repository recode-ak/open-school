import {
  GetStudentIdleUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { LocalZone } from '@o-scl/kernel';
import { KeepTermScreenDef } from '@o-scl/ui';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type StepContext,
} from 'dmg-ui';
import { NO_NAME } from '../decide-enrollment-request/enrollment-requests.scode';
import type { IdleAnswer, KeepState } from './keep-term.types';

type Screen = typeof KeepTermScreenDef;
type Data = DataOf<Screen>;
type Step = StepContext<Screen, unknown>;

/**
 * Код экрана «Оставить»: состояние дела — по чтению простоя записи
 * (`getStudentIdle`, право — у домена): ждёт ментора — `open`; на паузе —
 * `paused` с её последним днём; иначе по отметкам и прогрессу — снова занимается, решение уже принято, ждёт итога
 * или больше не учится. Отказ чтения `ACCESS_DENIED`, `UNAUTHORIZED` или
 * записи нет — `left` (имя не читается); прочий отказ — экран отказывает.
 * Имя — профиль студента (нет или отказ — «Студент»). Решения — `keepStudent`
 * с адресом экрана и сроком кнопки или ввода; выход — с днём `until` по зоне
 * человека или без срока. Ожидаемый отказ решения — экран остаётся и
 * перечитывается: строка состояния и есть ответ.
 *
 * @see ./keep-term.scode.test.ts
 */
export class KeepTermScreenCode extends ScreenCode<Screen> {
  /** Отказы чтения простоя, при которых студента в потоке для ментора нет. */
  private static readonly GONE: readonly string[] = [
    CoreErrors.ACCESS_DENIED.code,
    CoreErrors.UNAUTHORIZED.code,
    StudentErrors.NOT_FOUND.code,
  ];

  override readonly actions: ActionSteps<Screen> = {
    week: KeepTermScreenCode.decision('1w'),
    twoWeeks: KeepTermScreenCode.decision('2w'),
    silent: KeepTermScreenCode.decision(undefined),
    write: {
      command: ({ params, input }) => ({ ...params, remindIn: input.remindIn }),
      done: KeepTermScreenCode.kept,
      caught: KeepTermScreenCode.stay,
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    week: KeepTermScreenCode.whenOpen,
    twoWeeks: KeepTermScreenCode.whenOpen,
    silent: KeepTermScreenCode.whenOpen,
    write: KeepTermScreenCode.whenOpen,
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const idle = await read(GetStudentIdleUcDef, params);
    if (!idle.ok) {
      return KeepTermScreenCode.GONE.includes(idle.error.code)
        ? ok({ name: NO_NAME, state: 'left' })
        : idle;
    }
    const { userId } = idle.value;
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const name =
      (users.ok ? users.value.find((one) => one.uuid === userId) : undefined)
        ?.name ?? NO_NAME;
    // Пауза идёт — состояние `paused` (дело ментору пауза закрыла): день — его.
    const lastDay = idle.value.pause.current?.lastDay;
    return ok({
      name,
      state: KeepTermScreenCode.stateOf(idle.value),
      ...(lastDay === undefined ? {} : { lastDay }),
    });
  }

  /**
   * Состояние дела по чтению простоя. Не ждёт ментора: пауза идёт — студент
   * сам сказал, по какой день (взятие сняло отметки); отметки ментора нет —
   * цепочку сбросило действие студента; простой идёт (дело студента ждёт) —
   * ментора глушит решение «Оставить»; простой не идёт — программа пройдена
   * (ждёт итога) или запись больше не учится.
   */
  private static stateOf(idle: IdleAnswer): KeepState {
    if (idle.idle) return 'open';
    if (idle.pause.current !== undefined) return 'paused';
    if (idle.mentorNoticedAt === undefined) return 'resumed';
    if (idle.stalled) return 'kept';
    const { completed, total } = idle.progress;
    return idle.next === undefined && total > 0 && completed === total
      ? 'awaitsOutcome'
      : 'left';
  }

  /** Решение кнопкой: срок фиксированный, `undefined` — без срока. */
  private static decision(remindIn: string | undefined) {
    return {
      command: ({ params }: Step) =>
        remindIn === undefined ? { ...params } : { ...params, remindIn },
      done: KeepTermScreenCode.kept,
      caught: KeepTermScreenCode.stay,
    };
  }

  /** Выход по решению: срок есть — день напоминания по зоне человека. */
  private static kept(
    { data, context }: Step,
    { until }: { readonly until?: number },
  ) {
    return until === undefined
      ? KeepTermScreenDef.exits.keptQuiet.with({ name: data.name })
      : KeepTermScreenDef.exits.keptUntil.with({
          name: data.name,
          date: LocalZone.sentenceEnd(
            LocalZone.of(context.timeZone).formatShortDate(until),
          ),
        });
  }

  /** Ожидаемый отказ решения: остаться и перечитать — состояние ответит само. */
  private static stay({ params }: Step) {
    return KeepTermScreenDef.at(params);
  }

  /** Решения — только пока дело ждёт; иначе кнопок нет. */
  private static whenOpen({ data }: { readonly data: Data }) {
    return data.state === 'open' ? Availability.yes() : Availability.hidden();
  }
}
