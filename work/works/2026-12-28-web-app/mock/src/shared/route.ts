/**
 * Адрес макета живёт в hash: `#/a/timur/lesson/core-p3-l2-s1?program`.
 * Концепция, человек, экран; ссылку с ноутбука открывают на телефоне.
 */
export type Concept = 'a' | 'b';

const SCREENS = [
  'now',
  'lesson',
  'summary',
  'tasks',
  'school',
  // Места концепции Б: внизу телефона и слева на компьютере
  'stream',
  'people',
  // Чужая и своя учёба
  'student',
  'progress',
  'pause',
  'leave',
  // Школа, открытая всем
  'course',
  'read',
  'person',
  'enroll',
  // За пределами школы: нарисованы
  'telegram',
  'users',
  'polis',
  'dev',
] as const;
export type Screen = (typeof SCREENS)[number];

export type Route = {
  readonly concept: Concept;
  readonly personId: string;
  readonly screen: Screen;
  /** Открытый для чтения шаг; `null` — текущий. */
  readonly stepId: string | null;
  /** О ком или о чём экран: запись, задача, модуль, поток, человек, шаг. */
  readonly itemId: string | null;
  /** Поверх экрана открыта программа. */
  readonly program: boolean;
};

const isScreen = (value: string | undefined): value is Screen =>
  SCREENS.some((screen) => screen === value);

/** `null` — вход в макет: адрес пуст или не разобран. */
export const parseRoute = (hash: string): Route | null => {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [concept, personId, screen, last] = path
    .split('/')
    .map(decodeURIComponent);
  if (concept !== 'a' && concept !== 'b') return null;
  if (!personId || !isScreen(screen)) return null;
  return {
    concept,
    personId,
    screen,
    stepId: screen === 'lesson' && last ? last : null,
    itemId: screen !== 'lesson' && last ? last : null,
    program: query === 'program',
  };
};

export const formatRoute = (route: Route | null): string => {
  if (!route) return '#/';
  const path = [
    route.concept,
    route.personId,
    route.screen,
    route.stepId ?? route.itemId,
  ]
    .filter((part) => part !== null)
    .map(encodeURIComponent)
    .join('/');
  return `#/${path}${route.program ? '?program' : ''}`;
};

export type RoutePart = Partial<Omit<Route, 'concept' | 'personId'>>;

/** Другой экран того же человека: чего не назвали, то сброшено. */
export const partOf = (route: Route, part: RoutePart): Route => ({
  ...route,
  stepId: null,
  itemId: null,
  program: false,
  ...part,
});
