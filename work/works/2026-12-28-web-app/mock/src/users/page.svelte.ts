/**
 * Страница человека в users: каждая карточка спрашивает своё приложение и
 * ждёт его одна, без оглядки на соседей.
 */
import { mockData } from '../../data/mock.ts';
import type { Person, PersonPage } from '../../data/mock.types.ts';
import type { Route } from '../shared/route.ts';
import { school } from '../shared/school.svelte.ts';
import type { AppId, Replies } from './place.types.ts';
import { differing, viewOf } from './replies.ts';

const ALL: readonly AppId[] = ['school', 'polis', 'dev'];

/** Через сколько отвечает каждое, мс. */
const ANSWERS_IN: Readonly<Record<AppId, number>> = { school: 1100, polis: 700, dev: 350 };
/** Дольше не ждём: дальше — «недоступна». */
const GIVES_UP_IN = 1900;
const SLOWER = 4;

const nobody: Replies = {
  school: { received: false },
  polis: { received: false },
  dev: { received: false },
};

/** О ком страница users; `null` — экран другой или данных о человеке нет. */
export const usersPersonOf = (route: Route | null): Person | null => {
  if (route?.screen !== 'users') return null;
  const id = route.itemId ?? route.personId;
  return school.hasUsersPage(id) ? school.person(id) : null;
};

class UsersPage {
  /** Ответы, о которых спросили: пришли или ещё едут. */
  replies = $state.raw<Replies>(nobody);
  loading = $state.raw<Readonly<Record<AppId, boolean>>>({
    school: true,
    polis: true,
    dev: true,
  });
  #pages = $state.raw<readonly PersonPage[]>([]);
  #opened = '';
  /** Номер вопроса: ответ на прежний, если он опоздал, не берём. */
  readonly #turn: Record<AppId, number> = { school: 0, polis: 0, dev: 0 };

  /** Какой из трёх видов на странице. */
  get view(): PersonPage['id'] | null {
    return viewOf(this.replies, this.#pages);
  }

  /** `entry` — запись истории: вернулись «Назад» — карточки уже здесь. */
  open(aboutId: string, viewerId: string, entry: number) {
    const opened = `${aboutId}/${viewerId}`;
    if (this.#opened === `${opened}/${entry}`) return;
    // Сбой из «Меню» держится, пока смотрит тот же человек.
    if (!this.#opened.startsWith(`${opened}/`)) {
      this.#pages = mockData.personPages.filter(({ personId }) => personId === aboutId);
      this.replies = this.#page('all-received');
    }
    this.#opened = `${opened}/${entry}`;
    for (const app of ALL) this.#ask(app);
  }

  /** Другой вид: спрашиваем заново только тех, чей ответ изменился. */
  show(view: PersonPage['id']) {
    const next = this.#page(view);
    const asked = differing(this.replies, next);
    this.replies = next;
    for (const app of asked) this.#ask(app);
  }

  /** «Повторить» — у одной карточки: на этот раз приложение отвечает. */
  retry(app: AppId) {
    this.replies = { ...this.replies, [app]: this.#page('all-received')[app] };
    this.#ask(app);
  }

  slowDown() {
    for (const app of ALL) this.#ask(app, SLOWER);
  }

  reset() {
    this.#opened = '';
  }

  #page(view: PersonPage['id']): Replies {
    return this.#pages.find(({ id }) => id === view) ?? nobody;
  }

  #ask(app: AppId, slower = 1) {
    const turn = ++this.#turn[app];
    this.loading = { ...this.loading, [app]: true };
    const ms = this.replies[app].received ? ANSWERS_IN[app] * slower : GIVES_UP_IN;
    setTimeout(() => {
      if (turn === this.#turn[app]) this.loading = { ...this.loading, [app]: false };
    }, ms);
  }
}

export const usersPage = new UsersPage();
