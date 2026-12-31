import { RoundMarkArDef } from '@o-scl/domain/peer-review';
import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import {
  type GetMyAnswerUcDef,
  GetRoundUcDef,
  QuestionnairesModuleDef,
  type ReviseAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type Identified, type OutputOf, ok, UserCaller } from 'dmg-core';
import { VersionConflict } from 'dmg-core/app';
import { StubFacade, testAppContext, testUuid } from 'dmg-core/testing';
import { reviewDeps } from '../peer-review.fixture';
import {
  closedRound,
  MENTOR,
  NOON,
  ROUND,
  SUBJECT,
} from './round-mark.fixture';
import { RoundMarkRepoFake } from './round-mark.repo.fake';

type Mine = OutputOf<typeof GetMyAnswerUcDef>;
type Touched = Pick<
  OutputOf<typeof ReviseAnswerUcDef>,
  'roundId' | 'polisId' | 'about' | 'authorIds'
>;

/** Соученик: студент писал и о нём. */
export const MATE = testUuid('соученик');
export const ASKED = testUuid('строка студента');

export const as = (uuid: string) => new UserCaller<Identified>({ uuid });

/** Отправленный ответ студента: о менторе и о соученике; круг закрыт. */
export const mineSent = (round: Partial<Mine['round']> = {}): Mine => {
  const { app, polisId, occasion, refs, openedAt, closed } = closedRound();
  return {
    askedId: ASKED,
    round: {
      ...{ roundId: ROUND, app, polisId, occasion, refs, openedAt, closed },
      ...round,
    },
    sheet: { code: 'student', parts: [] },
    people: {
      mentor: [{ personId: MENTOR, as: { code: 'mentor', label: 'ментор' } }],
      classmates: [
        { personId: MATE, as: { code: 'classmate', label: 'соученик' } },
      ],
    },
    answer: {
      state: 'finished',
      finishedAt: 2,
      picked: {},
      steps: [],
      left: 0,
    },
  };
};

type Closed = ReturnType<typeof closedRound>;

/** Закрытый круг, где кроме ментора сказал и студент: о менторе и о соученике. */
export const sentRound = (over: Partial<Closed> = {}): Closed => {
  const round = closedRound(over);
  const about = (part: string, personId: string) => ({
    ...{ part, personId, question: 'text' },
    said: { words: 'Прежний отзыв' },
  });
  return {
    ...round,
    answers: [
      ...(round.answers ?? []),
      {
        ...{ askedId: ASKED, personId: SUBJECT, sheet: 'student' },
        ...{ finishedAt: 2, answered: true },
        said: [about('mentor', MENTOR), about('classmates', MATE)],
      },
    ],
  };
};

/** О ком и кто — как называет polis: в ответе студента сказано о двоих. */
export const touched = (over: Partial<Touched> = {}): Touched => ({
  ...{ roundId: ROUND, polisId: testUuid('полис') },
  ...{ about: [MENTOR, MATE], authorIds: [SUBJECT] },
  ...over,
});

/** Мир двух операций: polis с закрытым кругом и отметки школы. */
export class SequelWorld {
  readonly roundMarks = new RoundMarkRepoFake();
  readonly polis = new StubFacade(QuestionnairesModuleDef);
  readonly taskTurns = new TaskTurnsFake();
  ctx = testAppContext({ at: NOON });
  /** Миг переноса; нет — перенесённых кругов не бывает. */
  roundsMovedAt = async (): Promise<number | undefined> => undefined;

  constructor() {
    this.polis.answer(GetRoundUcDef, () => ok(sentRound()));
  }

  /** Круг из прежних окон: polis называет его перенесённым, школа о нём не говорила. */
  imported(): this {
    this.polis.answer(GetRoundUcDef, () => ok(sentRound({ imported: true })));
    return this;
  }

  /** О круге уже сказано — отметка со «сказано». */
  told(): this {
    this.roundMarks.seed({
      ...{ uuid: ROUND, createdAt: 2, updatedAt: 2, version: 0, toldAt: 2 },
    });
    return this;
  }

  deps() {
    return reviewDeps({
      ...{ app: this.ctx.app, facades: [this.polis] },
      ...{
        roundMarks: this.roundMarks,
        taskTurns: this.taskTurns,
        roundsMovedAt: () => this.roundsMovedAt(),
      },
    });
  }

  /** Диск отметок отказал: записать нельзя. */
  broken(): this {
    this.roundMarks.failOn(ROUND);
    return this;
  }

  /** Отметку успел изменить кто-то ещё: запись не принята. */
  conflicted(): this {
    this.roundMarks.save = (mark) =>
      Promise.reject(new VersionConflict(RoundMarkArDef, mark.uuid));
    return this;
  }

  /** Предупреждения о пропавших сообщениях. */
  lost = () =>
    this.ctx.logs.filter(
      ({ level, source }) => level === 'warn' && source === 'RoundSequels',
    );
  mark = async () => (await this.roundMarks.findById(ROUND))?.snapshot();
  events = () =>
    this.ctx.published.map(({ name, payload }) => ({ name, payload }));
  /** Что спросили и записали в polis, по порядку. */
  asked = () => this.polis.received.map(({ def }) => def.name);
}
