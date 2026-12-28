import { formatRoute, parseRoute, type Route } from './route.ts';

class Router {
  route = $state.raw<Route | null>(parseRoute(location.hash));

  constructor() {
    history.scrollRestoration = 'manual';
    const read = () => {
      this.route = parseRoute(location.hash);
    };
    addEventListener('popstate', read);
    addEventListener('hashchange', read);
  }

  /** Новая запись в истории: «Назад» вернёт сюда. */
  open(route: Route | null) {
    history.pushState({ inside: true }, '', formatRoute(route));
    this.route = route;
  }

  /** Тот же пункт истории с другим адресом. */
  swap(route: Route | null) {
    history.replaceState(history.state, '', formatRoute(route));
    this.route = route;
  }

  /** Меняет часть адреса; вне пути ничего не делает. */
  to(part: Partial<Omit<Route, 'concept' | 'personId'>>, how: 'open' | 'swap') {
    if (!this.route) return;
    this[how]({ ...this.route, stepId: null, program: false, ...part });
  }

  openProgram() {
    if (this.route) this.open({ ...this.route, program: true });
  }

  /** Закрыть программу — то же, что «Назад», если открыли её здесь. */
  closeProgram() {
    if (!this.route?.program) return;
    if (history.state?.inside) history.back();
    else this.swap({ ...this.route, program: false });
  }
}

export const router = new Router();
