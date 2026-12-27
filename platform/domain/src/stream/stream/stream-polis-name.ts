import { PolisText } from './polis-text';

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
    return `${head}${new PolisText(this.moduleTitle).line(room)}${tail}`;
  }
}
