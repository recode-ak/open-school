import type { ReviewAnswerCard } from '@o-scl/ui';

/** Данные экрана чтения: карточка или пусто. */
export type ReviewCardData = {
  readonly data: { readonly review?: ReviewAnswerCard | undefined };
};
