/** Ответы школы, polis и dev по описанию места: что рассказать и куда вести. */
import { mockData } from '../../data/mock.ts';
import type {
  DevCard,
  PolisCard,
  Received,
  RecordStatus,
  SchoolCard,
} from '../../data/mock.types.ts';
import type { RoutePart } from '../shared/route.ts';
import { outcomeTitles } from '../shared/stream.ts';
import { dayOf, dayTitle, dayWords } from '../shared/time.ts';
import { unbroken } from '../shared/words.ts';
import type {
  AppId,
  CardAnswer,
  CardCount,
  CardRow,
  Replies,
  Viewer,
} from './place.types.ts';

const nameOf = (id: string) => mockData.people.find((person) => person.id === id)?.name ?? '';
const streamOf = (id: string) => mockData.streams.find((stream) => stream.id === id);

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const dayAt = (at: string, { timeZone }: Viewer) =>
  dayTitle(dayOf(Date.parse(at), timeZone));

const fact = (
  text: string,
  note: string | null = null,
  counts: readonly CardCount[] = [],
): CardRow => ({ kind: 'fact', text: unbroken(text), note, counts });

const here = (rows: readonly CardRow[]): Received<readonly CardRow[]> => ({
  received: true,
  value: rows,
});

// --- Школа ---

const states: Readonly<Record<RecordStatus, string>> = {
  enrolled: 'Ждёт старта потока',
  active: 'Учится',
  abandoned: 'Запись «перестал учиться»',
  advanced: `Модуль ${outcomeTitles.advanced.toLowerCase()}`,
  not_advanced: `Модуль ${outcomeTitles.not_advanced.toLowerCase()}`,
  unfinished: `Модуль ${outcomeTitles.unfinished.toLowerCase()}`,
};

/**
 * Сказанное одно для всех, различается ссылка: себе — своя учёба, ментору —
 * карточка студента. Участие не получено — чей это студент, школа не знает.
 */
const schoolLink = (
  { studies }: SchoolCard,
  aboutId: string,
  viewer: Viewer,
): { title: string; to: RoutePart } => {
  if (viewer.id === aboutId)
    return { title: 'Моя учёба в школе', to: { screen: 'progress' } };
  const mentored = studies.received
    ? studies.value.find(
        ({ status, streamId }) =>
          status === 'active' && streamOf(streamId)?.mentorId === viewer.id,
      )
    : undefined;
  return mentored
    ? {
        title: 'Карточка студента в школе',
        to: { screen: 'student', itemId: mentored.recordId },
      }
    : { title: 'Подробно в школе', to: { screen: 'person', itemId: aboutId } };
};

const schoolAnswer = (card: SchoolCard, aboutId: string, viewer: Viewer): CardAnswer => {
  const reviews = mockData.reviews
    .filter(({ id }) => card.reviewIds.includes(id))
    .toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const last = reviews[0];
  return {
    parts: [
      {
        title: 'Участие и итоги',
        rows: card.studies.received
          ? here(
              card.studies.value
                .toReversed()
                .map(({ streamId, status }) =>
                  fact(streamOf(streamId)?.title ?? '', states[status]),
                ),
            )
          : card.studies,
        empty: 'Пока не учится.',
      },
      {
        // Школа читает его вместе с участием: нет участия — нет и занятия.
        title: 'Последнее занятие',
        rows: card.studies.received
          ? here(
              card.lastStudiedAt === null
                ? []
                : [
                    fact(
                      capital(
                        dayWords(Date.parse(card.lastStudiedAt), viewer.now, viewer.timeZone),
                      ),
                    ),
                  ],
            )
          : card.studies,
        empty: 'Занятий ещё не было.',
      },
      {
        // Карточка читается за секунды: последний — целиком, остальные — в школе.
        title: reviews.length > 1 ? `Последний отзыв из ${reviews.length}` : 'Отзыв',
        rows: here(
          last
            ? [
                {
                  kind: 'quote',
                  text: unbroken(last.text),
                  note: [
                    nameOf(last.authorId),
                    last.direction === 'mentor_about_student' ? 'ментор' : null,
                    streamOf(last.streamId)?.title ?? null,
                    dayAt(last.at, viewer),
                  ]
                    .filter((part) => part !== null)
                    .join(', '),
                  counts: [],
                },
              ]
            : [],
        ),
        empty: 'Отзывов пока нет.',
      },
    ],
    link: schoolLink(card, aboutId, viewer),
  };
};

// --- polis ---

const roles = { member: 'Участник', organizer: 'Организатор' } as const;

const polisAnswer = (card: PolisCard, aboutId: string): CardAnswer => ({
  parts: [
    {
      title: 'Потоки',
      rows: here(
        card.memberships
          .toReversed()
          .map((it) =>
            fact(streamOf(it.streamId)?.title ?? '', roles[it.role], [
              { title: 'Цели', done: it.goalsDone, total: it.goalsTotal },
              { title: 'Уроки', done: it.lessonsDone, total: it.lessonsTotal },
            ]),
          ),
      ),
      empty: 'Пока нигде не участвует.',
    },
  ],
  link: { title: 'Подробно в polis', to: { screen: 'polis', itemId: aboutId } },
});

// --- dev ---

const devAnswer = (card: DevCard, aboutId: string, viewer: Viewer): CardAnswer => ({
  parts: [
    {
      title: 'Помощь с задачами',
      rows: here(card.helpedWith.map(({ title, at }) => fact(title, dayAt(at, viewer)))),
      empty: 'Пока не было.',
    },
  ],
  link: { title: 'Подробно в dev', to: { screen: 'dev', itemId: aboutId } },
});

export const answerOf = (
  app: AppId,
  replies: Replies,
  aboutId: string,
  viewer: Viewer,
): Received<CardAnswer> => {
  const { school, polis, dev } = replies;
  if (app === 'school')
    return school.received
      ? { received: true, value: schoolAnswer(school.value, aboutId, viewer) }
      : school;
  if (app === 'polis')
    return polis.received
      ? { received: true, value: polisAnswer(polis.value, aboutId) }
      : polis;
  return dev.received
    ? { received: true, value: devAnswer(dev.value, aboutId, viewer) }
    : dev;
};
