type Data = Readonly<Record<string, string>>;

/**
 * Предупреждение, которое за один день говорят об одном и том же один раз,
 * сколько бы прогонов ни было. Память — процесса: после перезапуска скажет ещё
 * раз.
 */
export class DailyWarning {
  private day = '';
  private told = new Set<string>();

  constructor(private readonly say: (data: Data) => void) {}

  warn(day: string, about: Data): void {
    if (day !== this.day) {
      this.day = day;
      this.told = new Set();
    }
    const key = Object.values(about).join(':');
    if (this.told.has(key)) return;
    this.told.add(key);
    this.say({ ...about, day });
  }
}
