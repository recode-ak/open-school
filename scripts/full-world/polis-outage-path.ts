import { NEWCOMER_ID, STREAM } from './main-path.world';
import { CARD, PathSteps } from './path-steps';

const REQUEST = 'stream.enrollmentRequest';
/** Весть, а не карточка дела: слова у них одни. */
const NEWS = 'Новая задача: Борис просится в поток';
const DOWN = 'Сервис недоступен';
const LATE = 'Ответ задерживается';
const REPORT = 'recordAppReport';

/**
 * polis лежит посередине. Лежал до нажатия — человек видит отказ, у школы и в
 * polis всё по-прежнему. Упал, когда вызов уже ушёл, — школа доводит начатое
 * сама, один раз: и когда polis вызова не получил, и когда исполнил, а ответить
 * не успел. Ночью так же: записи о дне polis сделал, а ответы пропали.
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
    await steps.part('Путь 2: записи о дне сделаны, а ответы пропали', () =>
      this.lostReports(),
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
    await steps.polis('урок 1 закрыт, открыт один урок 2', () =>
      steps.studies(NEWCOMER_ID, 'Урок 2'),
    );
    await steps.walk({
      who: 'boris',
      path: ['/start', '🎓 Моя учёба', '▶️ Продолжить занятие'],
      expect: 'Урок 2',
    });
  }

  /**
   * Задания идут по одному: рвём ответы всех трёх записей — общей, в цели
   * проекта и в цели студента.
   */
  private async lostReports(): Promise<void> {
    const { steps } = this;
    const { world, gate } = steps.stage;
    const day = world.clock.day();
    await steps.later(20);
    await steps.walk({
      who: 'boris',
      press: '✅ Выполнено',
      expect: 'Тело 2.2',
    });
    let cuts = 0;
    const cut = () =>
      gate.cut(REPORT, 'answer', async () => {
        world.missAnswer('polis');
        cuts++;
        if (cuts < 3) cut();
      });
    cut();
    await steps.clock(1, '00:25');
    const read = async () => ({
      own: await world.polis.personDay(NEWCOMER_ID, day),
      common: await world.polis.streamDay(STREAM.uuid, day),
    });
    const marked = async (status: string) => {
      const marks = world.reportMarks(day);
      return (
        (marks.length === 3 && marks.every((it) => it === status)) ||
        `отметки школы: ${marks.join(', ')}`
      );
    };
    await steps.polis('ответы трёх записей пропали', async () =>
      cuts === 3 ? marked('pending') : `пропало: ${cuts}`,
    );
    const before = await read();
    const minutes = before.common[0]?.minutes ?? 0;
    if (minutes < 20)
      throw new Error(`Времени мало: ${JSON.stringify(before)}`);
    await steps.later(15);
    await steps.polis('после повтора школа считает их сделанными', () =>
      marked('sent'),
    );
    await steps.polis(
      `записей по одной, ${minutes} мин — в общей и в цели студента`,
      async () => {
        const { own, common } = await read();
        const isOwn = PathSteps.isStudentDay(own, 'Урок 1', minutes);
        return isOwn === true
          ? PathSteps.isOne(common, 'Занимался один', minutes)
          : isOwn;
      },
    );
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
