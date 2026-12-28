/** Пути макета: кто, что делает и готово ли это в концепции. */
import type { Concept, Screen } from './route.ts';

export type MockPath = {
  readonly title: string;
  readonly who: string;
  readonly hint: string;
  /** `null` — ещё не построен. */
  readonly start: { readonly personId: string; readonly screen: Screen } | null;
};

export type ConceptInfo = {
  readonly id: Concept;
  readonly letter: string;
  readonly title: string;
  readonly question: string;
  readonly ready: boolean;
  readonly paths: readonly MockPath[];
};

const later = (title: string, who: string): MockPath => ({
  title,
  who,
  hint: '',
  start: null,
});

export const concepts: readonly ConceptInfo[] = [
  {
    id: 'a',
    letter: 'А',
    title: 'От дела',
    question: 'Что мне сейчас делать?',
    ready: true,
    paths: [
      {
        title: 'Занятие вечером',
        who: 'Тимур',
        hint: 'Учится на расстоянии: у него 19:10, в школе 21:10. Вчера закончил урок, сегодня начинает следующий.',
        start: { personId: 'timur', screen: 'now' },
      },
      {
        title: 'Занятие закрылось само',
        who: 'Аружан',
        hint: 'Отошла, прошёл час без действий. Занятие ещё можно вернуть.',
        start: { personId: 'aruzhan', screen: 'now' },
      },
      later('Кто пропал', 'Алексей'),
      later('Разобрать задачи', 'Алексей'),
      later('Присмотреться и записаться', 'Данияр, Айгерим'),
      later('Как у меня идёт', 'Марина'),
    ],
  },
  {
    id: 'b',
    letter: 'Б',
    title: 'От места',
    question: 'Где я и что вокруг?',
    ready: false,
    paths: [],
  },
];
