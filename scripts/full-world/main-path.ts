import type { ChatStep } from 'dmg-ui/tg-bot/testing';
import { STREAM, STUDENT_ID } from './main-path.world';
import type { Stage } from './stage';
import { WorldProcess } from './world-process';

const CARD = ['/start', '🏫 Школа', '📚 Потоки', STREAM.title] as const;
/** Столько ждём, пока сделанное ботом появится в polis. */
const POLIS_MS = 15_000;
const NEWS_MS = 40_000;

/**
 * Путь выпуска: студент вступил → прошёл урок → решил задачу → получил итог дня
 * → ушёл. После каждого шага сверяется и чат, и то, что лежит в polis.
 */
export class MainPath {
  constructor(
    private readonly stage: Stage,
    private readonly say: (text: string) => void,
  ) {}

  async run(): Promise<void> {
    await this.join();
    await this.lesson();
    await this.task();
    await this.day();
    await this.leave();
  }

  private async join(): Promise<void> {
    await this.walk(
      { who: 'mentor', say: '/start', expectBtn: '🛠️ Менторинг' },
      {
        who: 'anna',
        path: [...CARD, '📝 Записаться'],
        expect: 'кодовое слово',
      },
      { who: 'anna', say: STREAM.keyword, expect: 'Заявка отправлена' },
    );
    await this.polis('заявка — дело ментора', () =>
      this.has(1, 'stream.enrollmentRequest'),
    );
    await this.arrives('mentor', 'Аня просится в поток');
    await this.walk(
      { who: 'mentor', press: '▶️ К задаче', expectBtn: '✅ Принять' },
      { who: 'mentor', press: '✅ Принять', expectBtn: 'Да' },
      { who: 'mentor', press: 'Да', to: 'anna', until: 'принял тебя' },
    );
    await this.polis('студент в полисе потока', () => this.isMember());
    await this.polis('заявка закрыта', () =>
      this.has(0, 'stream.enrollmentRequest'),
    );
  }

  private async lesson(): Promise<void> {
    await this.walk(
      {
        who: 'anna',
        path: ['/start', '🎓 Моя учёба', '▶️ Начать занятие'],
        expect: 'Тело 1.1',
      },
      { who: 'anna', press: '✅ Выполнено', expect: 'Тело 1.2' },
      { who: 'anna', press: '✅ Выполнено', expect: 'пройден' },
      { who: 'anna', press: '⏹ Завершить занятие', expect: 'Занятие' },
    );
  }

  /**
   * Утренний обход на четвёртый день видит три полных дня без учёбы и заводит
   * дело студенту; решает его занятие.
   */
  private async task(): Promise<void> {
    await this.clock(4, '12:00');
    await this.polis('учёба стоит — дело студента', () =>
      this.has(1, 'stream.studyStalled'),
    );
    await this.arrives('anna', 'Новая задача: учёба в потоке');
    await this.walk(
      { who: 'anna', press: '▶️ К задаче', expectBtn: '▶️ К учёбе' },
      { who: 'anna', press: '▶️ К учёбе', expect: 'Тело 2.1' },
      {
        who: 'anna',
        press: '▶️ Начать занятие',
        expectBtn: '✅ Выполнено',
      },
      { who: 'anna', press: '✅ Выполнено', expect: 'Тело 2.2' },
    );
    await this.polis('дело решено', () => this.has(0, 'stream.studyStalled'));
  }

  private async day(): Promise<void> {
    const { clock, polis } = this.stage.world;
    const day = clock.day();
    await this.clock(0, '22:00');
    await this.arrives('anna', 'твой итог дня');
    await this.arrives('mentor', 'Занимались: 1 из 1');
    await this.clock(1, '00:25');
    await this.polis('запись о дне студента — одна', async () => {
      const said = await polis.personDay(STUDENT_ID, day);
      return (
        (said.length === 1 && !!said[0]?.includes('Урок 2')) || said.join()
      );
    });
    await this.polis('запись о дне потока', async () => {
      const said = await polis.streamDay(STREAM.uuid, day);
      return said.some((it) => it.includes('Занимался один')) || said.join();
    });
  }

  private async leave(): Promise<void> {
    await this.walk(
      { who: 'anna', path: [...CARD, '🚪 Покинуть учёбу'], expectBtn: 'Да' },
      { who: 'anna', press: 'Да' },
    );
    await this.polis('студента в полисе потока нет', async () => {
      const isMember = (await this.isMember()) === true;
      return !isMember || 'он всё ещё состоит';
    });
  }

  private async walk(...steps: ChatStep[]): Promise<void> {
    for (const step of steps) await this.stage.walk.step(step);
  }

  private clock(days: number, time: string, checks = {}): Promise<void> {
    const { walk, world } = this.stage;
    const shift = walk.clockStep(world.clock.until(days, time));
    return this.walk({ clock: shift, ...checks });
  }

  /** Весть, которую шлёт не ответ на действие, а событие или задание. */
  private async arrives(who: string, text: string): Promise<void> {
    const person = this.stage.chats.person(who);
    await WorldProcess.until(
      () => `${who}: «${text}»; последнее: ${person.lines().at(-1)?.text}`,
      () => person.lines().some((it) => it.text.includes(text)),
      NEWS_MS,
    );
    this.say(`  ${who} получает «${text}»`);
  }

  /** Ждёт, пока в polis станет так; не стало — провал с последним увиденным. */
  private async polis(
    what: string,
    probe: () => Promise<string | true>,
  ): Promise<void> {
    let last: string | true = '';
    await WorldProcess.until(
      () => `polis: ${what}; там: ${last}`,
      async () => {
        last = await probe();
        return last === true;
      },
      POLIS_MS,
    );
    this.say(`  polis: ${what}`);
  }

  private async isMember(): Promise<string | true> {
    const members = await this.stage.world.polis.members(STREAM.uuid);
    return members.includes(STUDENT_ID) || members.join(', ');
  }

  private async has(count: number, kind: string): Promise<string | true> {
    const tasks = await this.stage.world.polis.tasks(kind);
    return tasks.length === count || JSON.stringify(tasks);
  }
}
