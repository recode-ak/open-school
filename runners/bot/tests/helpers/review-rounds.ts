import { ReviewRoundIds, TEST_SCHOOL } from '@o-scl/assembly';
import { DerivedPolisIds } from '@o-scl/assembly/testing';
import {
  type FateKey,
  ReviewRound,
  type ReviewRoundRole,
} from '@o-scl/domain/peer-review/contract';
import {
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  type Caller,
  type Command,
  type OutputOf,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { JsonFile } from 'dmg-core/app';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { WorldCampaign, WorldReview } from '../worlds/types';
import type { TestApp } from './test-app';

type RoundDef = (typeof QuestionnairesModuleDef)['useCases'][number];
type Round = OutputOf<typeof GetRoundUcDef>;
/** В какой части листа о ком спрашивают. */
type Part = 'student' | 'mentor' | 'classmates';

const PARTS = {
  ...{ mentor_student: 'student', student_mentor: 'mentor' },
  student_student: 'classmates',
} as const satisfies Record<WorldReview['direction'], Part>;

/**
 * Круги отзывов приложения теста: polis у него в памяти, и файлов у кругов нет.
 * Пишет и читает настоящими операциями — мимо беседы, а не мимо правил polis.
 */
export class ReviewRounds {
  constructor(
    private readonly app: Pick<TestApp, 'apiApp'> & {
      readonly bus: Pick<TestApp['bus'], 'delivered'>;
    },
  ) {}

  /** Круг судьбы; нет его — `undefined`. */
  async of(key: FateKey): Promise<Round | undefined> {
    await this.app.bus.delivered();
    const { roundId } = new ReviewRoundIds(key);
    const res = await this.app.apiApp.dispatch(
      QuestionnairesModuleDef,
      GetRoundUcDef.command({ roundId }),
      ReviewRounds.system(),
      testTrace(),
    );
    return res.ok ? res.value : undefined;
  }

  /** Строка спрошенного: по ней открываются окно и ввод. */
  static askedId(key: FateKey, role: ReviewRoundRole): string {
    return new ReviewRoundIds(key).askedId(role);
  }

  /** Отзыв автора о человеке — пока ответ не закончен, его никто не видит. */
  async say(
    authorId: string,
    askedId: string,
    about: { part: Part; personId: string; text: string },
  ): Promise<void> {
    const { part, personId, text: words } = about;
    const input = { askedId, part, personId, question: 'text' };
    await this.run(
      SaveAnswerUcDef.command({ ...input, said: { words } }),
      ReviewRounds.person(authorId),
    );
  }

  /** О ком автор уже написал: свои слова ему видны и в открытом круге. */
  async saidBy(authorId: string, askedId: string): Promise<string[]> {
    const mine = expectOk(
      await this.app.apiApp.dispatch(
        QuestionnairesModuleDef,
        GetMyAnswerUcDef.command({ askedId }),
        ReviewRounds.person(authorId),
        testTrace(),
      ),
    );
    return mine.answer.steps.flatMap(({ personId, said }) =>
      personId && said ? [personId] : [],
    );
  }

  /** Закончить ответ: ответили все — круг закрыт, весть о нём доставлена. */
  async finish(authorId: string, askedId: string): Promise<void> {
    const by = ReviewRounds.person(authorId);
    await this.run(FinishAnswerUcDef.command({ askedId }), by);
    await this.app.bus.delivered();
  }

  /** polis в памяти закрывает кончившиеся круги при первом обращении к анкетам. */
  async closeDue(): Promise<void> {
    await this.of({ scopeId: '', subjectId: '', fateKind: 'left' });
    await this.app.bus.delivered();
  }

  /**
   * Окна и отзывы мира (`peer-review/*.json`) — кругами: кончившееся окно —
   * закрытым, у живого слова записаны, а ответы не закончены. Днём всего
   * сказанного становится «сейчас» приложения. Зовут до бота, иначе люди мира
   * получили бы вести.
   */
  async seed(
    paths: { campaigns: string; reviews: string },
    now: number,
  ): Promise<void> {
    const rows = async <T>(path: string) =>
      ((await new JsonFile(path).read()) ?? []) as T[];
    const windows = await rows<WorldCampaign>(paths.campaigns);
    const reviews = await rows<WorldReview>(paths.reviews);
    // Сначала открыть все: конец первого же круга читает состав потока, а с ним
    // в polis закрывается всё, что в мире завершено, — там круга уже не открыть.
    // Поток с живым кругом так и останется в polis открытым: миру это не мешает
    for (const window of windows) await this.open(window, now);
    for (const window of windows) {
      const own = reviews.filter((it) => it.campaignId === window.uuid);
      await this.answer(window, own, window.expiresAt <= now);
    }
    await this.app.bus.delivered();
  }

  private async open(window: WorldCampaign, now: number): Promise<void> {
    const { scopeId, expiresAt, createdAt: settledAt } = window;
    const { subjectOutcome: outcome, mentorId } = window.payload;
    const key = ReviewRounds.keyOf(window);
    const { roundId } = new ReviewRoundIds(key);
    const round = new ReviewRound({
      ...{ roundId, askedIds: ReviewRounds.askedIds(key), key, mentorId },
      polisId: new DerivedPolisIds(TEST_SCHOOL.polis.id, scopeId).polisId,
      fate: { outcome, participantIds: window.participants },
      settledAt,
      ...(expiresAt > now && { expiresAt }),
    });
    await this.run(
      OpenRoundUcDef.command(round.input()),
      ReviewRounds.system(),
    );
  }

  /** Записать отзывы окна; кончилось оно — оба ответа закончены. */
  private async answer(
    window: WorldCampaign,
    reviews: readonly WorldReview[],
    isOver: boolean,
  ): Promise<void> {
    const { mentorId } = window.payload;
    const askedIds = ReviewRounds.askedIds(ReviewRounds.keyOf(window));
    for (const { authorId, recipientId: personId, ...said } of reviews) {
      const askedId = askedIds[authorId === mentorId ? 'mentor' : 'student'];
      const part = PARTS[said.direction];
      await this.say(authorId, askedId, { part, personId, text: said.text });
    }
    if (!isOver) return;
    await this.finish(mentorId, askedIds.mentor);
    await this.finish(window.subjectId, askedIds.student);
  }

  private static keyOf(window: WorldCampaign): FateKey {
    const { scopeId, subjectId } = window;
    const { subjectOutcome: outcome } = window.payload;
    const hasLeft = outcome === 'dropped' || outcome === 'never_started';
    return { scopeId, subjectId, fateKind: hasLeft ? 'left' : 'completed' };
  }

  private static askedIds(key: FateKey) {
    const mentor = ReviewRounds.askedId(key, 'mentor');
    return { mentor, student: ReviewRounds.askedId(key, 'student') };
  }

  private async run<D extends RoundDef>(command: Command<D>, by: Caller) {
    expectOk(
      await this.app.apiApp.dispatch(
        QuestionnairesModuleDef,
        command,
        by,
        testTrace(),
      ),
    );
  }

  /** Человек по id: в копии людей его может не быть, а отзывы он писал. */
  private static person(uuid: string): Caller {
    return new UserCaller({ uuid });
  }

  private static system() {
    return new SystemCaller({
      kind: 'app',
      module: 'open-school-bot-tests',
      name: 'reviewRounds',
    });
  }
}
