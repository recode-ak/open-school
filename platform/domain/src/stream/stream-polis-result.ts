import { PolisText } from './stream/polis-text';
import type { StreamAr } from './stream/stream.ar';

const DEFAULT_RESULT = 'Поток завершён, исходы поставлены';
/** Предел результата проекта в polis: длиннее он не примет. */
const RESULT_LIMIT = 4000;

/** Результат потока словами проекта в polis: там он обязателен, в школе — нет. */
export class StreamPolisResult {
  constructor(private readonly stream: StreamAr) {}

  text(): string {
    const result = this.stream.promisedResult() ?? '';
    return new PolisText(result).block(RESULT_LIMIT) || DEFAULT_RESULT;
  }
}
