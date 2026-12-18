import { ok, type Result, type Timestamp } from 'dmg-core';
import type { TaskAr } from './task/task.ar';
import { DAY_MS, REMIND_PAUSE_DAYS, REMIND_SLACK_MS } from './task/task.types';

/**
 * Утренняя сводка одному исполнителю (DOM-06): какие его дела напомнить
 * сейчас, и отметка напоминания им (`TaskAr.remind`). Кандидаты — открытые
 * дела, которым «пора» (`TaskAr.reminderDue`), кроме видов со своей цепочкой
 * касаний (`selfTouchedKinds` — их объявляют владельцы). Пауза исполнителя:
 * последнее напоминание любой его задачи (и закрытой — иначе закрытие
 * сбрасывает паузу) моложе `REMIND_PAUSE_DAYS` суток — сводки нет, если
 * среди кандидатов нет дела со сроком; есть — в сводку идут все кандидаты.
 * Сводку (`remindersDue`) несёт последняя задача сводки: дела — по давности,
 * «всего» — открытые и не истёкшие дела исполнителя. `first` — по эпизоду
 * дела (вид и ключ) ещё не напоминали ни одной задаче, у всех исполнителей. Вход — все задачи исполнителя и задачи тех же дел у всех
 * исполнителей; напомненные регистрирует вызывающий.
 *
 * @see ./task-reminders.dcs.test.ts
 */
export class TaskReminders {
  constructor(
    private readonly mine: readonly TaskAr[],
    private readonly sameCases: readonly TaskAr[],
    private readonly selfTouchedKinds: readonly string[],
  ) {}

  /** Напомненные задачи исполнителя, давние первыми; напоминать нечего — пусто. */
  apply(at: Timestamp): Result<readonly TaskAr[], never> {
    const candidates = this.mine
      .filter(
        (task) =>
          !this.selfTouchedKinds.includes(task.kind) &&
          task.reminderDue(at) !== 'none',
      )
      .sort((a, b) => (a.isOpenedBefore(b) ? -1 : b.isOpenedBefore(a) ? 1 : 0));
    if (candidates.length === 0) return ok([]);
    const deadline = candidates.some(
      (task) => task.reminderDue(at) === 'deadline',
    );
    if (this.paused(at) && !deadline) return ok([]);
    // «Первое» — до отметок этого прогона: отметка не делает дело «старым».
    const first = new Set(candidates.filter((task) => this.isFirst(task)));
    const due = {
      tasks: candidates.map((task) => task.view()),
      total: this.mine.filter((task) => task.isOpen() && !task.isExpired(at))
        .length,
    };
    for (const task of candidates) {
      const res = task.remind(at, first.has(task));
      if (!res.ok) return res;
    }
    const carrier = candidates[candidates.length - 1] as TaskAr;
    const announced = carrier.announceReminders(due, at);
    if (!announced.ok) return announced;
    return ok(candidates);
  }

  /** Исполнителю напоминали меньше `REMIND_PAUSE_DAYS` суток назад (с запасом). */
  private paused(at: Timestamp): boolean {
    return this.mine.some(
      (task) =>
        task.remindedAt !== undefined &&
        at - task.remindedAt < REMIND_PAUSE_DAYS * DAY_MS - REMIND_SLACK_MS,
    );
  }

  /**
   * По эпизоду дела задачи ещё не напоминали никому. Эпизод — открытые
   * задачи этого вида и ключа и закрытые не раньше, чем открылась самая
   * давняя из них: смена исполнителя остаётся в эпизоде, а повторная просьба
   * после отказа (тот же ключ — запись студента) — новый эпизод.
   */
  private isFirst(task: TaskAr): boolean {
    const ofCase = [task, ...this.sameCases].filter((other) =>
      other.isFor(task.kind, task.key),
    );
    const start = Math.min(
      ...ofCase.filter((other) => other.isOpen()).map((o) => o.openedAt),
    );
    return !ofCase.some(
      (other) =>
        (other.isOpen() || other.isClosedSince(start)) &&
        other.remindedAt !== undefined,
    );
  }
}
