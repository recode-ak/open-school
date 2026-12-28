/** Какие ответы на странице и кого спросить заново, когда вид сменили. */
import type { PersonPage, Received } from '../../data/mock.types.ts';
import type { AppId, Replies } from './place.types.ts';

const APPS: readonly AppId[] = ['school', 'polis', 'dev'];

const same = (a: Received<unknown>, b: Received<unknown>): boolean =>
  a.received ? b.received && a.value === b.value : !b.received;

/** Чей ответ другой. Остальных не спрашиваем: их карточки стоят как стояли. */
export const differing = (now: Replies, next: Replies): readonly AppId[] =>
  APPS.filter((app) => !same(now[app], next[app]));

/** Вид, который сейчас на странице; после «Повторить» он может не совпасть ни с одним. */
export const viewOf = (
  now: Replies,
  pages: readonly PersonPage[],
): PersonPage['id'] | null =>
  pages.find((page) => differing(now, page).length === 0)?.id ?? null;
