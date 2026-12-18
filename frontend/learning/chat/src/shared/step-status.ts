import { ProgramMarks, type ProgramNodeStatus } from './program-marks';

/** Подписи статуса шага: слово для человека на каждое значение дерева. */
const TEXTS: Readonly<Record<ProgramNodeStatus, string>> = {
  completed: 'Пройден',
  current: 'В процессе',
  locked: 'Закрыт',
};

/** Подпись текущего шага записи, которая уже не учится: человек остановился здесь. */
const STOPPED_TEXT = 'Остановился здесь';

/**
 * Статус шага у студента в шапке карточки: значок тот же, что у строк
 * программы (`ProgramMarks`), и слово — «Пройден», «В процессе», «Закрыт»;
 * у текущего шага не учащейся записи — «📍 Остановился здесь».
 */
export class StepStatus {
  private constructor(
    private readonly status: ProgramNodeStatus,
    private readonly stopped: boolean,
  ) {}

  /** Статус по значению дерева прогресса и признаку остановки из данных экрана. */
  static of(status: ProgramNodeStatus, stopped = false): StepStatus {
    return new StepStatus(status, stopped);
  }

  /** Подпись статуса: «✅ Пройден», «📍 Остановился здесь». */
  get text(): string {
    const text =
      this.stopped && this.status === 'current'
        ? STOPPED_TEXT
        : TEXTS[this.status];
    return `${ProgramMarks.mark(this.status, this.stopped)} ${text}`;
  }
}
