import type {
  CampaignAuthorRole,
  CampaignContext,
  StudentLeftBy,
  StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import type {
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ListRoundsUcDef,
} from '@o-scl/domain/questionnaires/contract';
import type { OutputOf } from 'dmg-core';

/** Мой ответ в круге, как его отдаёт polis. */
export type MyAnswer = OutputOf<typeof GetMyAnswerUcDef>;

/** Круг целиком: чьи ответы и что в них стояло раньше. */
export type WholeRound = OutputOf<typeof GetRoundUcDef>;

/** Круг из списка или из своего ответа — общее у обоих. */
export type AnyRound = Pick<
  OutputOf<typeof ListRoundsUcDef>['items'][number],
  'app' | 'occasion' | 'refs' | 'expiresAt' | 'closed'
>;

/** Окно по отношению к человеку. */
export type RoundStatus = 'open' | 'sent' | 'opened' | 'closed' | 'returned';

/** О ком спрашивают: где в листе, кто он и что уже сказано. */
export type Recipient = {
  readonly personId: string;
  readonly part: string;
  readonly role: 'mentor' | 'student';
  readonly text?: string;
  /** Когда я снял отзыв о нём; видно только в закрытом круге. */
  readonly takenBackAt?: number;
};

/** Поля окна, одинаковые в карточке хаба и на экране. */
export type RoundCard = {
  readonly context: CampaignContext;
  readonly myRole: CampaignAuthorRole;
  readonly subjectOutcome: StudentOutcome;
  readonly leftBy?: StudentLeftBy;
  readonly closesAt: number;
};
