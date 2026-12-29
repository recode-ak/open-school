import type { ReportingMarks } from './study-past.types';

const WHY =
  'метка отчётности: open-polis без getReportingMark, нужен v0.21.0 (D-DEBT-71)';

/**
 * Метки отчётности polis. Операций в пакете ещё нет (выйдут в v0.21.0): до
 * подъёма `mark` и запись отказывают — без метки записи о студентах ушли бы
 * модели.
 */
export class PolisMarks implements ReportingMarks {
  active = async (): Promise<never> => {
    throw new Error(WHY);
  };
  setAuto = async (): Promise<never> => {
    throw new Error(WHY);
  };
}
