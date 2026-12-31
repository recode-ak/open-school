/** Где человек пишет: чей ответ и о ком отзыв. */
export type WordsAt = {
  readonly params: {
    readonly campaignId: string;
    readonly recipientId: string;
  };
};
