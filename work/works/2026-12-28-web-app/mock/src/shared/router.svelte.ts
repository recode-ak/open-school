import {
  formatRoute,
  parseRoute,
  partOf,
  type Route,
  type RoutePart,
} from './route.ts';

type EntryState = { readonly id: number; readonly inside?: boolean };

const stateNow = (): EntryState | null => history.state;
const newId = () => Date.now() + Math.random();

class Router {
  route = $state.raw<Route | null>(parseRoute(location.hash));
  /** Куда прокрутить открытый экран: «Назад» возвращает на то же место. */
  scroll = 0;
  #entry = stateNow()?.id ?? newId();
  readonly #scrolled = new Map<number, number>();

  constructor() {
    history.scrollRestoration = 'manual';
    history.replaceState({ ...stateNow(), id: this.#entry }, '');
    const read = () => {
      const id = stateNow()?.id;
      if (id !== undefined && id === this.#entry) return;
      this.#leave();
      this.#entry = id ?? newId();
      this.scroll = this.#scrolled.get(this.#entry) ?? 0;
      // Перешли по ссылке: запись новая, «Назад» останется внутри школы.
      if (id === undefined)
        history.replaceState({ id: this.#entry, inside: true }, '');
      this.route = parseRoute(location.hash);
    };
    addEventListener('popstate', read);
    addEventListener('hashchange', read);
  }

  /** Запись в истории: у «Назад» — та же, у перехода — новая. */
  get entry(): number {
    return this.#entry;
  }

  /** Новая запись в истории: «Назад» вернёт сюда. */
  open(route: Route | null) {
    this.#leave();
    this.#entry = newId();
    this.scroll = 0;
    history.pushState({ id: this.#entry, inside: true }, '', formatRoute(route));
    this.route = route;
  }

  /** Тот же пункт истории с другим адресом. */
  swap(route: Route | null) {
    this.scroll = 0;
    history.replaceState(history.state, '', formatRoute(route));
    this.route = route;
  }

  /** Меняет часть адреса; вне пути ничего не делает. */
  to(part: RoutePart, how: 'open' | 'swap') {
    if (this.route) this[how](partOf(this.route, part));
  }

  /** «Назад», если сюда пришли изнутри; по прямой ссылке — на `otherwise`. */
  back(otherwise: RoutePart) {
    if (stateNow()?.inside) history.back();
    else this.to(otherwise, 'swap');
  }

  openProgram() {
    if (this.route) this.open({ ...this.route, program: true });
  }

  /** Закрыть программу — то же, что «Назад», если открыли её здесь. */
  closeProgram() {
    if (!this.route?.program) return;
    if (stateNow()?.inside) history.back();
    else this.swap({ ...this.route, program: false });
  }

  #leave() {
    this.#scrolled.set(this.#entry, scrollY);
  }
}

export const router = new Router();

/** Ссылка на другой экран того же человека. */
export const hrefTo = (part: RoutePart): string =>
  router.route ? formatRoute(partOf(router.route, part)) : '#/';
