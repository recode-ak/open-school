import { NEWCOMER_ID, STREAM } from './main-path.world';
import { CARD, type PathSteps } from './path-steps';

const REQUEST = 'stream.enrollmentRequest';
const LESSON = 'study.lesson';
/** Весть, а не карточка дела: слова у них одни. */
const NEWS = 'Новая задача: Борис просится в поток';
const DOWN = 'Сервис недоступен';
const LATE = 'Ответ задерживается';

/**
 * polis лежит посередине. Лежал до нажатия — человек видит отказ, у школы и в
 * polis всё по-прежнему. Упал, когда вызов уже ушёл, — школа доводит начатое
 * сама, один раз: и когда polis вызова не получил, и когда исполнил, а ответить
 * не успел.
 */
export class PolisOutagePath {
  constructor(private readonly steps: PathSteps) {}

  async run(): Promise<void> {
    const { steps } = this;
    await steps.part('Путь 2: polis лежит — заявка не проходит', () =>
      this.refused(),
    );
    await steps.part('Путь 2: polis исполнил приём, а ответ пропал', () =>
      this.lostAnswer(),
    );
    await steps.part('Путь 2: урок закрыт, а до polis вызов не дошёл', () =>
      this.lostRequest(),
    );
  }

  private async refused(): Promise<void> {
    const { steps } = this;
    const { world } = steps.stage;
    await steps.clock(1, '10:00');
    await steps.walk({
      who: 'boris',
      path: [...CARD, '📝 Записаться'],
      expect: 'кодовое слово',
    });
    const before = await this.records();
    await world.stopService('polis');
    await steps.walk({ who: 'boris', say: STREAM.keyword, expect: DOWN });
    await world.resumeService('polis');
    await steps.polis('всё по-прежнему, у школы тоже', async () => {
      const now = await this.records();
      return now === before || `было ${before}\nстало ${now}`;
    });
    // Введённое цело: форма ждёт повтора с той же кнопкой
    await steps.walk({
      who: 'boris',
      press: '✅ Отправить',
      expect: 'Заявка отправлена',
    });
    await steps.arrives('mentor', NEWS);
    await steps.polis('заявка одна', () => steps.has(1, REQUEST));
  }

  private async lostAnswer(): Promise<void> {
    const { steps } = this;
    const { world, gate } = steps.stage;
    await steps.walk({
      who: 'mentor',
      press: '▶️ К задаче',
      expectBtn: '✅ Принять',
    });
    await steps.walk({ who: 'mentor', press: '✅ Принять', expectBtn: 'Да' });
    const isCut = gate.cut('addParticipant', 'answer', () =>
      world.crashService('polis'),
    );
    await steps.walk({ who: 'mentor', press: 'Да', expect: LATE });
    PolisOutagePath.must(isCut(), 'addParticipant');
    await world.resumeService('polis');
    await steps.polis('приём записан', () => steps.isMember(NEWCOMER_ID));
    // Начатое школа доводит сама — через минуту после последнего вызова
    await steps.later(2);
    await steps.arrives('boris', 'принял тебя');
    await steps.later(15);
    steps.exactly('boris', 'принял тебя', 1);
    steps.exactly('mentor', NEWS, 1);
    await steps.polis('период участия один, заявки нет', async () => {
      const periods = await world.polis.periods(STREAM.uuid, NEWCOMER_ID);
      if (periods !== 1) return `периодов: ${periods}`;
      return steps.has(0, REQUEST);
    });
  }

  private async lostRequest(): Promise<void> {
    const { steps } = this;
    const { world, gate } = steps.stage;
    await steps.walk(
      {
        who: 'boris',
        path: ['/start', '🎓 Моя учёба', '▶️ Начать занятие'],
        expect: 'Тело 1.1',
      },
      { who: 'boris', press: '✅ Выполнено', expect: 'Тело 1.2' },
    );
    const isCut = gate.cut('closeAppTask', 'request', () =>
      world.crashService('polis'),
    );
    await steps.walk({ who: 'boris', press: '✅ Выполнено', expect: LATE });
    PolisOutagePath.must(isCut(), 'closeAppTask');
    await world.resumeService('polis');
    await steps.later(2);
    await steps.polis('урок 1 закрыт, открыт один урок 2', async () => {
      const lessons = await world.polis.tasksOf(LESSON, NEWCOMER_ID);
      const titles = lessons.join();
      return (lessons.length === 1 && titles.includes('Урок 2')) || titles;
    });
    await steps.walk({
      who: 'boris',
      path: ['/start', '🎓 Моя учёба', '▶️ Продолжить занятие'],
      expect: 'Урок 2',
    });
  }

  /** Записи о потоке с двух сторон: в polis и у школы. */
  private async records(): Promise<string> {
    const { world } = this.steps.stage;
    return `${await world.polis.snapshot(STREAM.uuid)}\n${world.schoolRecords()}`;
  }

  private static must(isCut: boolean, operation: string): void {
    if (!isCut) throw new Error(`Обрыва не было: школа не звала ${operation}`);
  }
}
