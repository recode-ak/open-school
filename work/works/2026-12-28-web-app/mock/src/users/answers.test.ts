import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import type { PersonPage } from '../../data/mock.types.ts';
import { answerOf } from './answers.ts';
import type { AppId, CardAnswer, Replies, Viewer } from './place.types.ts';
import { differing, viewOf } from './replies.ts';

const pages = mockData.personPages;
const page = (id: PersonPage['id']): PersonPage => {
  const found = pages.find((it) => it.id === id);
  if (!found) throw new Error(`Нет вида ${id}`);
  return found;
};
const viewer = (id: string): Viewer => ({
  id,
  timeZone: 'Asia/Almaty',
  now: Date.parse(mockData.now),
});
const answer = (app: AppId, replies: Replies, viewerId = 'aleksey'): CardAnswer => {
  const reply = answerOf(app, replies, 'aidar', viewer(viewerId));
  if (!reply.received) throw new Error(`${app} не отвечает`);
  return reply.value;
};
const lines = ({ parts }: CardAnswer) =>
  parts.map(({ title, rows }) => [
    title,
    rows.received ? rows.value.map(({ text, note }) => [text, note]) : null,
  ]);

test('школа рассказывает своё: участие, последнее занятие, последний отзыв целиком', () => {
  const said = lines(answer('school', page('all-received')));
  expect(said.slice(0, 2)).toEqual([
    [
      'Участие и итоги',
      [
        ['Алгоритмика: ядро, осень 2026', 'Учится'],
        ['Синтаксис, лето 2026', 'Модуль пройден'],
      ],
    ],
    ['Последнее занятие', [['Сегодня', null]]],
  ]);
  const [title, reviews] = said[2] ?? [];
  expect(title).toBe('Последний отзыв из 2');
  expect(reviews?.[0]?.[1]).toBe('Аружан, Синтаксис, лето 2026, 26 сентября');
});

test('молчит polis — школа не отдаёт ни участия, ни последнего занятия, отзывы остаются', () => {
  const { parts } = answer('school', page('part-missing'));
  expect(parts.map(({ rows }) => rows.received)).toEqual([false, false, true]);
});

test('школа не отвечает — polis и dev отвечают как прежде', () => {
  const silent = page('school-silent');
  expect(answerOf('school', silent, 'aidar', viewer('aleksey')).received).toBe(false);
  for (const app of ['polis', 'dev'] as const)
    expect(answer(app, silent)).toEqual(answer(app, page('all-received')));
});

test('данных действительно нет — это пустой список, а не «не получены»', () => {
  const { parts } = answer('school', {
    ...page('all-received'),
    school: {
      received: true,
      value: { reviewIds: [], lastStudiedAt: null, studies: { received: true, value: [] } },
    },
  });
  expect(parts.map(({ rows }) => rows)).toEqual(
    parts.map(() => ({ received: true, value: [] })),
  );
});

test('ссылка школы зависит от того, кто смотрит', () => {
  const all = page('all-received');
  expect(answer('school', all, 'aidar').link.to).toEqual({ screen: 'progress' });
  expect(answer('school', all, 'aleksey').link.to).toEqual({
    screen: 'student',
    itemId: 'aidar-core',
  });
  const person = { screen: 'person', itemId: 'aidar' } as const;
  expect(answer('school', all, 'daniyar').link.to).toEqual(person);
  // Без ответа polis школа не знает, что смотрит ментор этого студента.
  expect(answer('school', page('part-missing'), 'aleksey').link.to).toEqual(person);
});

test('сменили вид — заново спрашиваем только тех, чей ответ другой', () => {
  const [all, silent, part] = [
    page('all-received'),
    page('school-silent'),
    page('part-missing'),
  ];
  expect(differing(all, all)).toEqual([]);
  expect(differing(all, silent)).toEqual(['school']);
  expect(differing(all, part)).toEqual(['school', 'polis']);
  expect(differing(silent, part)).toEqual(['school', 'polis']);
});

test('вид узнаём по ответам; повторили одного — вид уже ни один из трёх', () => {
  for (const it of pages) expect(viewOf(it, pages)).toBe(it.id);
  const all = page('all-received');
  expect(viewOf({ ...page('school-silent'), school: all.school }, pages)).toBe('all-received');
  expect(viewOf({ ...page('part-missing'), polis: all.polis }, pages)).toBeNull();
});
