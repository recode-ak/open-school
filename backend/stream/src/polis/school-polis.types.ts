/** Где в polis живут потоки школы. */
export type SchoolPolis = {
  /** Полис школы: внутри него заводятся полисы потоков. */
  readonly id: string;
  /** Начало имени потока в polis: `<namePrefix>/<модуль> - <номер>`. */
  readonly namePrefix: string;
};
