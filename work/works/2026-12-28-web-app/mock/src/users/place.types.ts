/**
 * Место users «карточка на странице человека». Описывает его users: приложение
 * отвечает по этому описанию, а рисует users. Кто ответил, странице всё равно.
 */
import type { PersonPage, Received } from '../../data/mock.types.ts';
import type { RoutePart } from '../shared/route.ts';

export type AppId = 'school' | 'polis' | 'dev';

/** Что ответили приложения — каждое за себя. */
export type Replies = Pick<PersonPage, AppId>;

/** Кому отвечают: от этого зависит только ссылка, а не сказанное. */
export type Viewer = {
  readonly id: string;
  readonly timeZone: string;
  readonly now: number;
};

export type CardAnswer = {
  readonly parts: readonly CardPart[];
  /** Точный экран приложения, а не его главная. */
  readonly link: { readonly title: string; readonly to: RoutePart };
};

export type CardPart = {
  readonly title: string;
  /** Не получено — на месте части видно пропуск; остальная карточка стоит. */
  readonly rows: Received<readonly CardRow[]>;
  /** Что сказать, когда данных действительно нет. */
  readonly empty: string;
};

export type CardRow = {
  readonly kind: 'fact' | 'quote';
  readonly text: string;
  readonly note: string | null;
  readonly counts: readonly CardCount[];
};

export type CardCount = {
  readonly title: string;
  readonly done: number;
  readonly total: number;
};
