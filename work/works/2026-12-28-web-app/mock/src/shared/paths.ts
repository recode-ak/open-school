/** Пути макета: кто, что делает и готово ли это в концепции. */
import type { Concept, Screen } from './route.ts';

export type MockPath = {
  readonly title: string;
  readonly who: string;
  readonly hint: string;
  readonly start: {
    readonly personId: string;
    readonly screen: Screen;
    /** О ком экран, если не о самом человеке. */
    readonly itemId?: string;
  };
};

export type ConceptInfo = {
  readonly id: Concept;
  readonly letter: string;
  readonly title: string;
  readonly question: string;
  readonly ready: boolean;
  readonly paths: readonly MockPath[];
};

/** Другое приложение, поэтому одна на обе концепции. */
const inUsers: MockPath = {
  title: 'Страница человека в users',
  who: 'Айдар',
  hint: 'Смотрит Алексей. Страницу рисует users, а школа, polis и dev рассказывают каждый своё. Она одна на обе концепции.',
  start: { personId: 'aleksey', screen: 'users', itemId: 'aidar' },
};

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
      {
        title: 'Кто пропал',
        who: 'Алексей',
        hint: 'Ведёт поток. Кто ждёт ответа, кто без занятий, у кого пауза — и карточка каждого.',
        start: { personId: 'aleksey', screen: 'now' },
      },
      {
        title: 'Разобрать задачи',
        who: 'Алексей',
        hint: 'Четыре решения подряд: кто не занимается, итог, просьба вернуться, заявка.',
        start: { personId: 'aleksey', screen: 'tasks' },
      },
      {
        title: 'Присмотреться и записаться',
        who: 'Данияр',
        hint: 'Гость, входа нет. Можно всё прочитать и уйти, а можно записаться.',
        start: { personId: 'daniyar', screen: 'now' },
      },
      {
        title: 'Заявка ждёт',
        who: 'Айгерим',
        hint: 'Вчера попросилась в идущий поток, решает Алексей.',
        start: { personId: 'aigerim', screen: 'now' },
      },
      {
        title: 'Как у меня идёт',
        who: 'Марина',
        hint: 'Учёба на паузе. Посмотреть свой прогресс и продлить паузу.',
        start: { personId: 'marina', screen: 'now' },
      },
      {
        title: 'Задач нет',
        who: 'Айдар',
        hint: 'Что видит студент, от которого ничего не ждут.',
        start: { personId: 'aidar', screen: 'tasks' },
      },
      {
        title: 'Покинуть учёбу',
        who: 'Ерлан',
        hint: 'Одиннадцать дней без занятий. Можно взять паузу, можно уйти, а потом попроситься обратно.',
        start: { personId: 'erlan', screen: 'tasks' },
      },
      {
        title: 'Просится обратно',
        who: 'Дамир',
        hint: 'Ушёл месяц назад, вчера попросился в поток. Что ответит ментор, решаешь ты: «Меню», «Глазами ментора».',
        start: { personId: 'damir', screen: 'now' },
      },
      inUsers,
    ],
  },
  {
    id: 'b',
    letter: 'Б',
    title: 'От места',
    question: 'Где я и что вокруг?',
    ready: true,
    paths: [
      {
        title: 'Занятие вечером',
        who: 'Тимур',
        hint: 'Видит дорогу модуля и себя на ней. Урок — одной страницей, после «Завершить» дорога закрашивается дальше.',
        start: { personId: 'timur', screen: 'now' },
      },
      {
        title: 'Занятие закрылось само',
        who: 'Аружан',
        hint: 'Прошёл час без действий. Вернуть занятие можно прямо с дороги.',
        start: { personId: 'aruzhan', screen: 'now' },
      },
      {
        title: 'Кто пропал',
        who: 'Алексей',
        hint: 'Весь поток таблицей: где каждый, когда занимался, что с ним. Карточка — рядом, таблица стоит на месте.',
        start: { personId: 'aleksey', screen: 'now' },
      },
      {
        title: 'Разобрать задачи',
        who: 'Алексей',
        hint: 'Те же четыре решения, но каждое — у студента, рядом с его прогрессом.',
        start: { personId: 'aleksey', screen: 'tasks' },
      },
      {
        title: 'Присмотреться и записаться',
        who: 'Данияр',
        hint: 'Гость, входа нет. Программа — открытая книга, «Записаться» — в конце дороги.',
        start: { personId: 'daniyar', screen: 'now' },
      },
      {
        title: 'Заявка ждёт',
        who: 'Айгерим',
        hint: 'Стоит в начале дороги: вчера попросилась в идущий поток, решает Алексей.',
        start: { personId: 'aigerim', screen: 'now' },
      },
      {
        title: 'Как у меня идёт',
        who: 'Марина',
        hint: 'Учёба на паузе. На дороге — её занятия и сама пауза, здесь же её продлевают.',
        start: { personId: 'marina', screen: 'now' },
      },
      {
        title: 'Задач нет',
        who: 'Айдар',
        hint: 'Что видит студент, от которого ничего не ждут.',
        start: { personId: 'aidar', screen: 'tasks' },
      },
      {
        title: 'Покинуть учёбу',
        who: 'Ерлан',
        hint: 'Одиннадцать дней без занятий. Паузу и уход выбирают на дороге, там же потом просятся обратно.',
        start: { personId: 'erlan', screen: 'tasks' },
      },
      {
        title: 'Просится обратно',
        who: 'Дамир',
        hint: 'Дорога стоит там, где он ушёл месяц назад. Что ответит ментор, решаешь ты: «Меню», «Глазами ментора».',
        start: { personId: 'damir', screen: 'now' },
      },
      inUsers,
    ],
  },
];
