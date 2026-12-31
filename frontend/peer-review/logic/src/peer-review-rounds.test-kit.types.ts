import type { StudentLeftBy } from '@o-scl/domain/peer-review/contract';
import type { ModuleOutcome } from '@o-scl/domain/stream/contract';

/** Окно мира тестов. */
export type RoundSpec = {
  readonly role?: 'mentor' | 'subject';
  readonly streamId?: string;
  readonly subjectId?: string;
  readonly moduleOutcome?: ModuleOutcome;
  /** Студент ушёл: спрашивают только о менторе. */
  readonly leftBy?: StudentLeftBy;
  /** Что записано: человек → текст. */
  readonly said?: Readonly<Record<string, string>>;
  /** Что автор снял: человек → прежний текст. */
  readonly takenBack?: Readonly<Record<string, string>>;
  readonly finished?: boolean;
  readonly closed?: 'all' | 'expired' | 'app';
  /** Круг не про отзывы: чужое приложение или другой повод. */
  readonly foreign?: {
    readonly app?: string;
    readonly occasion?: { readonly kind: string };
  };
};
