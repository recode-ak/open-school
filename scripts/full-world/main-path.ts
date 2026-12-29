import { STREAM, STUDENT_ID } from './main-path.world';
import { CARD, type PathSteps } from './path-steps';

/**
 * Путь выпуска: студент вступил → прошёл урок → решил задачу → получил итог дня
 * → ушёл. После каждого шага сверяется и чат, и то, что лежит в polis.
 */
export class MainPath {
  constructor(private readonly steps: PathSteps) {}

  async run(): Promise<void> {
    const { steps } = this;
    await steps.part('Путь 1: вступление', () => this.join());
    await steps.part('Путь 1: урок', () => this.lesson());
    await steps.part('Путь 1: задача', () => this.task());
    await steps.part('Путь 1: итог дня', () => this.day());
    await steps.part('Путь 1: уход', () => this.leave());
  }

  private async join(): Promise<void> {
    const { steps } = this;
    await steps.walk(
      { who: 'mentor', say: '/start', expectBtn: '🛠️ Менторинг' },
      {
        who: 'anna',
        path: [...CARD, '📝 Записаться'],
        expect: 'кодовое слово',
      },
      { who: 'anna', say: STREAM.keyword, expect: 'Заявка отправлена' },
    );
    await steps.polis('заявка — дело ментора', () =>
      steps.has(1, 'stream.enrollmentRequest'),
    );
    await steps.arrives('mentor', 'Аня просится в поток');
    await steps.walk(
      { who: 'mentor', press: '▶️ К задаче', expectBtn: '✅ Принять' },
      { who: 'mentor', press: '✅ Принять', expectBtn: 'Да' },
      { who: 'mentor', press: 'Да', to: 'anna', until: 'принял тебя' },
    );
    await steps.polis('студент в полисе потока', () =>
      steps.isMember(STUDENT_ID),
    );
    await steps.polis('заявка закрыта', () =>
      steps.has(0, 'stream.enrollmentRequest'),
    );
  }

  private async lesson(): Promise<void> {
    const { steps } = this;
    await steps.walk(
      {
        who: 'anna',
        path: ['/start', '🎓 Моя учёба', '▶️ Начать занятие'],
        expect: 'Тело 1.1',
      },
      { who: 'anna', press: '✅ Выполнено', expect: 'Тело 1.2' },
      { who: 'anna', press: '✅ Выполнено', expect: 'пройден' },
      { who: 'anna', press: '⏹ Завершить занятие', expect: 'Занятие' },
    );
    await steps.polis('урок 1 закрыт, открыт один урок 2', () =>
      steps.studies(STUDENT_ID, 'Урок 2'),
    );
  }

  /**
   * Утренний обход на четвёртый день видит три полных дня без учёбы и заводит
   * дело студенту; решает его занятие.
   */
  private async task(): Promise<void> {
    const { steps } = this;
    await steps.clock(4, '12:00');
    await steps.polis('учёба стоит — дело студента', () =>
      steps.has(1, 'stream.studyStalled'),
    );
    await steps.arrives('anna', 'Новая задача: учёба в потоке');
    await steps.walk(
      { who: 'anna', press: '▶️ К задаче', expectBtn: '▶️ К учёбе' },
      { who: 'anna', press: '▶️ К учёбе', expect: 'Тело 2.1' },
      {
        who: 'anna',
        press: '▶️ Начать занятие',
        expectBtn: '✅ Выполнено',
      },
      { who: 'anna', press: '✅ Выполнено', expect: 'Тело 2.2' },
    );
    await steps.polis('дело решено', () => steps.has(0, 'stream.studyStalled'));
  }

  private async day(): Promise<void> {
    const { steps } = this;
    const { clock, polis } = this.steps.stage.world;
    const day = clock.day();
    await steps.clock(0, '22:00');
    await steps.arrives('anna', 'твой итог дня');
    await steps.arrives('mentor', 'Занимались: 1 из 1');
    await steps.clock(1, '00:25');
    const isOne = async () => {
      const said = await polis.personDay(STUDENT_ID, day);
      return (
        (said.length === 1 && !!said[0]?.includes('Урок 2')) || said.join()
      );
    };
    await steps.polis('запись о дне студента — одна', isOne);
    await steps.polis('запись о дне потока', async () => {
      const said = await polis.streamDay(STREAM.uuid, day);
      return said.some((it) => it.includes('Занимался один')) || said.join();
    });
    // Следующий прогон задания второй записи не добавил
    await steps.later(15);
    await steps.polis('запись о дне студента всё ещё одна', isOne);
  }

  private async leave(): Promise<void> {
    const { steps } = this;
    await steps.leaves('anna', STUDENT_ID);
  }
}
