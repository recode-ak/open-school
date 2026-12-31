import { join } from 'node:path';
import {
  DATA_FILES,
  type RoundsMoved,
  type RoundsMovedMark,
} from '@o-scl/assembly';
import { WishJsonRepo } from '@o-scl/be-wish';
import { REVIEW_ROUND_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import { COURSE_QUESTIONNAIRE_TASK_KINDS } from '@o-scl/domain/wish/contract';
import { SchoolTasks } from '../school-tasks';
import { PolisRounds } from './polis-rounds';
import type { RoundsExport } from './rounds-export';
import type {
  LateRecords,
  Refusal,
  ReturnArgs,
  ReturnSeen,
  RoundsMovePorts,
} from './rounds-move.types';
import { SchoolReturn } from './school-return';
import type { StepTalk } from './step-talk';

/** Дела, которых прежняя версия не знает: снять их после отката некому. */
const NEW_KINDS = [
  COURSE_QUESTIONNAIRE_TASK_KINDS.questionnaire,
  ...Object.values(REVIEW_ROUND_TASK_KINDS),
];

type Place = {
  readonly dbDir: string;
  readonly mark: RoundsMovedMark;
  /** Что в отметке; нет — не перенесено. */
  readonly moved: RoundsMoved | undefined;
  /** Прежние записи, какими они вышли бы сейчас; `unmark` их не читает. */
  readonly made: RoundsExport | undefined;
};

/** Перенесённые круги, которые разошлись с прежними записями: чьей рукой. */
type Touched = {
  /** Люди — на новой версии. */
  readonly people: readonly Refusal[];
  /** Прежняя версия, после отметки. */
  readonly old: readonly Refusal[];
};

/** Шаги возврата: `plan` считает, `back` закрывает, `unmark` снимает отметку. */
export class ReturnStep {
  private readonly school: SchoolReturn;

  constructor(
    private readonly args: ReturnArgs,
    private readonly place: Place,
    private readonly ports: Pick<RoundsMovePorts, 'now' | 'polis'>,
    private readonly talk: StepTalk,
  ) {
    this.school = new SchoolReturn(
      new PolisRounds(ports.polis(args.polisUrl)),
      new WishJsonRepo(join(place.dbDir, DATA_FILES.wish)),
      place.made?.file ?? { rounds: [] },
    );
  }

  /** Код выхода. */
  async run(): Promise<number> {
    const { mode } = this.args;
    if (mode === 'plan') return this.plan();
    if (this.place.moved) return mode === 'back' ? this.back() : this.unmark();
    if (mode === 'unmark') {
      this.talk.say('Отметки уже нет');
      return 0;
    }
    this.talk.refuse('Отметки о переносе нет: возвращать не с чего');
    return 1;
  }

  private async plan(): Promise<number> {
    const seen = await this.school.seen();
    const { fresh, moved, waiting, lost } = seen;
    const late = this.late();
    const { people, old } = ReturnStep.touchedBy(seen, late);
    const open = fresh.filter(({ closed }) => !closed).length;
    const windows = fresh.filter(({ refs }) => refs?.streamId).length;
    this.talk.say(
      `Новых кругов: ${fresh.length} — окон ${windows}, анкет ${fresh.length - windows}; открытых: ${open}`,
      `В них законченных ответов: ${seen.finished}, начатых и не законченных: ${seen.drafts}`,
      `Желаний, которые ждут новый круг: ${waiting}`,
      `Открытых дел новых видов: ${await this.newTasks()}`,
      `Перенесённых кругов: ${moved.length}, тронутых людьми: ${people.length}`,
      ...people.map(({ id, why }) => `  ${id} — ${why}`),
      ...(late.count > 0
        ? [
            `Прежняя версия писала после отметки, записей: ${late.count}; перенесённых среди них: ${old.length}`,
            ...old.map(({ id, why }) => `  ${id} — ${why}`),
          ]
        : []),
      ...(lost.length > 0
        ? [`Желаний, чьего круга в polis нет: ${lost.length}`]
        : []),
    );
    return 0;
  }

  private async back(): Promise<number> {
    const { school, talk } = this;
    const seen = await school.seen();
    if (!this.isReturnable(seen)) return 1;
    const open = seen.fresh.filter(({ closed }) => !closed).length;
    if (open === 0 && seen.waiting === 0) {
      talk.say('Возвращать нечего: новых открытых кругов и их желаний нет');
      return 0;
    }
    const what = `Закрыть новых кругов: ${open}, решить желаний: ${seen.waiting}, пропадёт начатых ответов: ${seen.drafts}.`;
    if (!talk.isAgreed(`${what} Бот остановлен, снимок сделан?`)) return 1;
    talk.say(`Закрыто кругов: ${await school.close(seen.fresh)}`);
    const { abandoned, confirmed } = await school.settle(this.ports.now());
    talk.say(
      `Желаний снято: ${abandoned}, закреплено: ${confirmed}`,
      'Дальше — отмена переноса в polis, потом unmark',
    );
    return 0;
  }

  /** Отказы — до первой записи. */
  private isReturnable(seen: ReturnSeen): boolean {
    const { talk, args } = this;
    const { lost, finished } = seen;
    const { people, old } = ReturnStep.touchedBy(seen, this.late());
    if (old.length > 0) {
      const what =
        'Прежняя версия писала после отметки: в polis этого нет, в прежних файлах — цело. Новая ещё не работала — back не нужен: отмена в polis, unmark и снова с выгрузки. Работала — у круга два продолжения, решает человек';
      talk.refuse(what, old);
    }
    if (people.length > 0) {
      const what =
        'Перенесённых касались на новой версии. В прежних файлах этого нет: возврат потеряет слова, а законченную анкету прежняя версия позовёт заново';
      talk.refuse(what, people);
    }
    if (old.length + people.length > 0) return false;
    if (lost.length > 0) {
      const why = 'его круга в polis нет';
      const what =
        'Желания ждут круги, которых нет. polis восстановлен из снимка без школы?';
      talk.refuse(
        what,
        lost.map((id) => ({ id, why })),
      );
      return false;
    }
    if (finished === (args.mode === 'back' ? (args.finished ?? 0) : 0)) {
      return true;
    }
    talk.refuse(
      `В новых кругах законченных ответов: ${finished}. Они останутся в polis, но прежняя версия их не покажет. Согласен — добавь --finished ${finished}`,
    );
    return false;
  }

  /** Новая версия без отметки не стартует, прежнюю с отметкой не пустит гейт. */
  private async unmark(): Promise<number> {
    const { fresh, moved, waiting } = await this.school.seen();
    const left = [
      ['открытых новых кругов', fresh.filter(({ closed }) => !closed).length],
      ['желаний, которые ждут новый круг', waiting],
      ['открытых дел новых видов', await this.newTasks()],
      ['перенесённых кругов', moved.length],
    ] as const;
    const still = left.filter(([, count]) => count > 0);
    if (still.length > 0) {
      const list = still.map(([what, count]) => `${what}: ${count}`);
      this.talk.refuse(`Рано, в polis ещё есть — ${list.join('; ')}`);
      return 1;
    }
    const question = 'Снять отметку? Новая версия без неё не запустится.';
    if (!this.talk.isAgreed(question)) return 1;
    await this.place.mark.remove();
    this.talk.say('Отметка снята, прежнюю версию можно ставить');
    return 0;
  }

  private late(): LateRecords {
    const { moved, made } = this.place;
    return moved && made
      ? made.writtenAfter(moved.at)
      : { count: 0, roundIds: new Set() };
  }

  private static touchedBy(
    { touched }: ReturnSeen,
    { roundIds }: LateRecords,
  ): Touched {
    const isOld = ({ id }: Refusal) => roundIds.has(id);
    return {
      people: touched.filter((it) => !isOld(it)),
      old: touched.filter(isOld),
    };
  }

  private async newTasks(): Promise<number> {
    const tasks = await SchoolTasks.read(this.args.polisUrl, 'rounds-move');
    return NEW_KINDS.reduce((sum, kind) => sum + tasks.count(kind), 0);
  }
}
