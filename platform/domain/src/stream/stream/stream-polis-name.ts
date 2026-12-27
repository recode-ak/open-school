/** Предел имени в polis: длиннее он не примет. */
const NAME_LIMIT = 500;

/**
 * Имя полиса и проекта потока: `<школа>/<модуль> - <номер>`. Ставится один раз,
 * при заведении; название потока в школе живёт отдельно и меняется без polis.
 * Номер различает потоки одного модуля, поэтому обрезается только модуль.
 */
export class StreamPolisName {
  constructor(
    private readonly school: string,
    private readonly moduleTitle: string,
    private readonly number: number,
  ) {}

  text(): string {
    const head = `${this.school}/`;
    const tail = ` - ${this.number}`;
    const room = NAME_LIMIT - head.length - tail.length;
    const module = this.moduleTitle.replace(/\s+/g, ' ').trim();
    const fitted =
      module.length > room ? `${module.slice(0, room - 1)}…` : module;
    return `${head}${fitted}${tail}`;
  }
}
