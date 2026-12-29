import type { ChatStep } from 'dmg-ui/tg-bot/testing';
import { STREAM } from './main-path.world';
import type { DayRecord, WeekRecord } from './polis-eyes';
import type { Stage } from './stage';
import { WorldProcess } from './world-process';

/** Столько ждём, пока сделанное ботом появится в polis. */
const POLIS_MS = 15_000;
const NEWS_MS = 40_000;
/** Чем кончается имя цели студента в polis (`StudyWords.studentGoal`). */
const STUDENT_GOAL = ' — учёба';

const DAY_MS = 86_400_000;
/** Слова недели: проекта потока, цели учебного проекта и цели студента. */
const STUDY_WEEK = [
  { text: 'Занимался один человек. Закончен один урок.', isPersonal: false },
  { text: 'Закончен урок «Урок 1», 3 шага.', isPersonal: true },
  {
    text: 'Проект 1 из 1 «Первый проект»: 3 шага, пройден 1 урок из 3.',
    isPersonal: true,
  },
];

/** Кнопки от меню до карточки потока. */
export const CARD = ['/start', '🏫 Школа', '📚 Потоки', STREAM.title] as const;

/**
 * Слова, из которых складываются пути мира: шаг в чате, часы, весть и сверка с
 * тем, что лежит в polis.
 */
export class PathSteps {
  constructor(
    readonly stage: Stage,
    private readonly say: (text: string) => void,
  ) {}

  /** Часть пути; сорвалась — ошибка начинается с её имени. */
  async part(title: string, act: () => Promise<void>): Promise<void> {
    this.say(title);
    try {
      await act();
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      throw new Error(`Сорвалось: ${title}\n${text}`, { cause: error });
    }
  }

  async walk(...steps: ChatStep[]): Promise<void> {
    for (const step of steps) await this.stage.walk.step(step);
  }

  /** Часы мира вперёд до `time` школьного дня через `days` суток. */
  clock(days: number, time: string): Promise<void> {
    const { walk, world } = this.stage;
    return this.walk({ clock: walk.clockStep(world.clock.until(days, time)) });
  }

  /** Часы мира вперёд на `minutes`. */
  later(minutes: number): Promise<void> {
    return this.walk({ clock: `+${BigInt(minutes)}m` });
  }

  /** Весть, которую шлёт не ответ на действие, а событие или задание. */
  async arrives(who: string, text: string): Promise<void> {
    await WorldProcess.until(
      () => `${who}: «${text}»; последнее: ${this.last(who)}`,
      () => this.count(who, text) > 0,
      NEWS_MS,
    );
    this.say(`  ${who} получает «${text}»`);
  }

  /** Сколько сообщений с `text` у человека в чате. */
  count(who: string, text: string): number {
    const lines = this.stage.chats.person(who).lines();
    return lines.filter((it) => it.text.includes(text)).length;
  }

  /** Время в последнем сообщении с `text`: «1 ч 25 мин» — 85. */
  minutesSaid(who: string, text: string): number {
    const lines = this.stage.chats.person(who).lines();
    const said = lines.findLast((it) => it.text.includes(text))?.text ?? '';
    const [, hours = '0', minutes] = /(?:(\d+) ч )?(\d+) мин/.exec(said) ?? [];
    if (minutes === undefined) {
      throw new Error(`${who}: в «${text}» времени нет: ${said}`);
    }
    return Number(hours) * 60 + Number(minutes);
  }

  /** Сообщений с `text` ровно столько, и новых за это время не пришло. */
  exactly(who: string, text: string, count: number): void {
    const seen = this.count(who, text);
    if (seen !== count) {
      throw new Error(`${who}: «${text}» — ${seen} раз, а ждали ${count}`);
    }
    this.say(`  у ${who} «${text}» — ${count}`);
  }

  /** Ждёт, пока в polis станет так; не стало — провал с последним увиденным. */
  async polis(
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

  /** Человек уходит из потока сам: прощание в чате, и в полисе его нет. */
  async leaves(who: string, personId: string): Promise<void> {
    await this.walk(
      { who, path: [...CARD, '🚪 Покинуть учёбу'], expect: 'Покинуть учёбу?' },
      { who, press: 'Да', expect: 'Ты покинул учёбу' },
    );
    await this.polis(`${who} в полисе потока не состоит`, async () => {
      const isMember = (await this.isMember(personId)) === true;
      return !isMember || 'он всё ещё состоит';
    });
  }

  /** Состоит ли человек в полисе потока; нет — кто там. */
  async isMember(personId: string): Promise<string | true> {
    const members = await this.stage.world.polis.members(STREAM.uuid);
    return members.includes(personId) || `состоят: ${members.join(', ')}`;
  }

  /** Открыт один урок `title`: прежние закрыты. */
  async studies(personId: string, title: string): Promise<string | true> {
    const { polis } = this.stage.world;
    const lessons = await polis.tasksOf('study.lesson', personId);
    return (
      (lessons.length === 1 && !!lessons[0]?.includes(title)) ||
      `открыты: ${lessons.join(', ')}`
    );
  }

  /** Открытых дел вида `kind` ровно столько; нет — какие есть. */
  async has(count: number, kind: string): Promise<string | true> {
    const tasks = await this.stage.world.polis.tasks(kind);
    return tasks.length === count || JSON.stringify(tasks);
  }

  /** Запись о дне одна, с этими словами и временем; нет — какие есть. */
  static isOne(
    records: readonly DayRecord[],
    text: string,
    minutes: number,
  ): string | true {
    const [one] = records;
    const isIt =
      records.length === 1 &&
      one?.text.includes(text) &&
      one.minutes === minutes;
    return isIt || JSON.stringify(records);
  }

  /**
   * Записей о дне студента две: в цели учебного проекта — урок `lesson`, без
   * времени; в цели студента — место в программе и это время.
   */
  static isStudentDay(
    records: readonly DayRecord[],
    lesson: string,
    minutes: number,
  ): string | true {
    const inStudentGoal = ({ goal }: DayRecord) =>
      goal?.endsWith(STUDENT_GOAL) === true;
    const [own, ...moreOwn] = records.filter(inStudentGoal);
    const [project, ...moreProject] = records.filter(
      (it) => !inStudentGoal(it),
    );
    const isIt =
      moreOwn.length + moreProject.length === 0 &&
      project?.goal !== undefined &&
      project.text.includes(lesson) &&
      project.minutes === undefined &&
      own !== undefined &&
      /проект 1 из \d+ «/i.test(own.text) &&
      own.minutes === minutes;
    return isIt || JSON.stringify(records);
  }

  /**
   * Недель три, по одной: у потока — о группе, в цели учебного проекта и в цели
   * студента — о нём. Человек на обоих путях закончил урок 1 и начал урок 2 — три
   * шага.
   */
  static isStudyWeek(
    records: readonly WeekRecord[],
    personId: string,
    sunday: string,
  ): string | true {
    const inGoal = (isStudent: boolean) => (it: WeekRecord) =>
      it.goal !== undefined && it.goal.endsWith(STUDENT_GOAL) === isStudent;
    const places = [
      records.filter((it) => it.goal === undefined),
      records.filter(inGoal(false)),
      records.filter(inGoal(true)),
    ];
    const [monday = ''] = new Date(Date.parse(sunday) - 6 * DAY_MS)
      .toISOString()
      .split('T');
    const isIt = places.every(([one, ...rest], i) => {
      const { text, isPersonal } = STUDY_WEEK[i] ?? {};
      return (
        rest.length === 0 &&
        one?.text === text &&
        one?.personId === (isPersonal ? personId : undefined) &&
        one?.span === `${monday}–${sunday}`
      );
    });
    return isIt || JSON.stringify(records);
  }

  private last(who: string): string {
    return this.stage.chats.person(who).lines().at(-1)?.text ?? 'пусто';
  }
}
