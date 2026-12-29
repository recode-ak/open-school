import type { WorldService } from './full-world.types';

type Known = {
  readonly process: string;
  readonly text: string;
  readonly why: string;
  /** Обычно, только пока этот сервис лежит или едва поднялся. */
  readonly during?: WorldService;
};

/** Что полный мир пишет в журналы всегда — и почему это не беда. */
const KNOWN: readonly Known[] = [
  {
    process: 'bus',
    text: 'Список приложений не получен',
    why: 'шина поднята раньше polis: ему нужен её адрес',
  },
  {
    process: 'bus',
    text: 'Приложение open-school ещё не подключалось',
    why: 'списка приложений у шины ещё нет, а бот пришёл впервые',
  },
  {
    process: 'polis',
    text: 'не задан INTAKE_PORT',
    why: 'приём сессий миру не нужен',
  },
  { process: 'polis', text: 'не заданы MODEL_', why: 'модели в мире нет' },
  {
    process: 'polis',
    text: 'Шина не принимает события',
    why: 'мир сам уронил шину',
    during: 'bus',
  },
  {
    process: 'bot',
    text: 'проверь DEEPSEEK_API_KEY',
    why: 'модели в мире нет',
  },
  {
    process: 'bot',
    text: 'События издателя polis не приходят: молчит',
    why: 'часы мира прыгнули: столько вестей и правда не было',
  },
  {
    process: 'bot',
    text: 'События издателя polis не приходят: нет ответа',
    why: 'мир сам уронил шину',
    during: 'bus',
  },
  {
    process: 'bot',
    text: 'События издателя polis не приходят: остановлен',
    why: 'мир сам погасил polis',
    during: 'polis',
  },
  {
    process: 'bot',
    text: 'Группу студентов нужно настроить',
    why: 'у группы заменителя скрыта история',
  },
  {
    process: 'bot',
    text: 'недели группы в polis не будет: никто не занимался',
    why: 'мир начинается в среду: неделя до неё пустая',
  },
  {
    process: 'bot',
    text: 'Сервис недоступен',
    why: 'мир сам уронил polis',
    during: 'polis',
  },
  {
    process: 'bot',
    text: ': SERVICE_UNAVAILABLE',
    why: 'задание школы не достучалось: мир сам уронил polis',
    during: 'polis',
  },
];

const TROUBLE = /\[?(warn|error)\]?\b/i;
/** Уровень строки — первый в ней: `error` бывает и внутри предупреждения. */
const LEVEL = /\[(warn|error)\]|^error:/i;

/**
 * Предупреждения и ошибки журналов: известные — счётом и с причиной, новые —
 * дословно, чтобы среди привычных они не потерялись.
 */
export class TroubleLog {
  /** Чего мир обычно не пишет: «кто: строка». */
  readonly fresh: string[] = [];
  /** Из них — ошибки. */
  readonly errors: string[] = [];
  private readonly counts = new Map<Known, number>();

  /** `outages` — какие сервисы сейчас лежат или только что подняты. */
  note(process: string, line: string, outages: readonly WorldService[]): void {
    if (!TROUBLE.test(line)) return;
    const known = KNOWN.find(
      (it) =>
        it.process === process &&
        line.includes(it.text) &&
        (it.during === undefined || outages.includes(it.during)),
    );
    if (known !== undefined) {
      this.counts.set(known, (this.counts.get(known) ?? 0) + 1);
      return;
    }
    this.fresh.push(`${process}: ${line}`);
    if (/error/i.test(LEVEL.exec(line)?.[0] ?? '')) {
      this.errors.push(`${process}: ${line}`);
    }
  }

  /** Известное: сколько раз, кто и почему это обычно. */
  known(): string[] {
    return [...this.counts].map(
      ([{ process, text, why }, count]) =>
        `${count} × ${process}: «${text}» — ${why}`,
    );
  }
}
