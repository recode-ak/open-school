/** Разобранный вызов команды. */
export type RehearsalArgs = {
  /** Копия данных школы: с ней бот и работает. */
  readonly copy: string;
  readonly polisUrl: string;
  readonly minutes: number;
  /** На сколько часов вперёд часы бота. */
  readonly shiftHours: number;
  readonly feedPort: number;
  /** Каталог другой версии школы; нет — эта. */
  readonly bot?: string;
};

/** Вызовы Bot API числами. */
export type CallCounts = {
  readonly methods: Readonly<Record<string, number>>;
  readonly toPeople: number;
  /** Скольким разным людям. */
  readonly people: number;
  readonly toGroups: number;
};
