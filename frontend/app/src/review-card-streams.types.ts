/** Поток, в полисе которого лежат отзывы. */
export type ReviewStream = {
  readonly polisId: string;
  readonly startDate: number;
};

/** Потоки для чтения отзывов; `onlyLatest` — взяты не все, а столько последних. */
export type LatestStreams<T extends ReviewStream> = {
  readonly streams: readonly T[];
  readonly onlyLatest?: number;
};
