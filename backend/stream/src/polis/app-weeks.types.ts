import type { DomainError, Result } from 'dmg-core';
import type { Trace } from 'dmg-core/app';
import type { StreamDeps } from '../stream.module';

/** Неделя для «Отчётности» polis — вход её операции `recordAppWeek`. */
export type AppWeek = {
  readonly reportId: string;
  readonly polisId: string;
  /** Нет — запись о всей группе, в проекте потока. */
  readonly goalId?: string;
  /** О чьём труде; только вместе с целью. */
  readonly personId?: string;
  /** Понедельник и воскресенье, `ГГГГ-ММ-ДД`. */
  readonly from: string;
  readonly to: string;
  /** Главное — первым предложением: оно станет строкой у компании. */
  readonly text: string;
};

/**
 * Порт записи недели в polis: операции `recordAppWeek` в `open-polis` ещё нет.
 * С её тегом порт уйдёт, задания позовут её сами (`this.call`).
 */
export type AppWeeks = {
  /** Повтор с тем же id — успех; отказы — `ReportErrors`. */
  record(week: AppWeek, trace: Trace): Promise<Result<unknown, DomainError>>;
};

/** Зависимости недельных заданий, пока вызов — порт. */
export type AppWeeksDeps = StreamDeps & { readonly appWeeks: AppWeeks };
