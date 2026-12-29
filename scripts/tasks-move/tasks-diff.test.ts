import { describe, expect, it } from 'bun:test';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import { testUuid } from 'dmg-core/testing';
import { TasksDiff } from './tasks-diff';
import {
  ANNA,
  type Item,
  item,
  listsOf,
  MENTOR,
  NOW,
  seenAs,
} from './tasks-move.test-kit';

const KIND = STREAM_TASK_KINDS.studentIdle;
const full = item('x', {
  personIds: [MENTOR, ANNA],
  goalId: testUuid('goal'),
  due: '2026-12-31',
  expiresAt: NOW,
});
const lines = (there: Item | undefined, wanted: Item | undefined = full) =>
  new TasksDiff(
    listsOf({ [KIND]: wanted ? [wanted] : [] }),
    there ? [seenAs(KIND, there)] : [],
  ).lines();

describe('TasksDiff', () => {
  it('то же самое — пусто; порядок людей не важен', () => {
    expect(lines({ ...full, personIds: [ANNA, MENTOR] })).toEqual([]);
  });

  it.each<[string, Partial<Item>]>([
    ['текст', { text: 'иной' }],
    ['ссылки', { refs: {} }],
    ['люди', { personIds: [MENTOR] }],
    ['полис', { polisId: testUuid('polis:иной') }],
    ['цель', { goalId: undefined }],
    ['ждёт с', { since: 1 }],
    ['сделать до', { due: undefined }],
    ['срок', { expiresAt: undefined }],
  ])('разошлось: %s', (name, over) => {
    expect(lines({ ...full, ...over })).toEqual([`${KIND} x: не то — ${name}`]);
  });

  it('в polis нет и в polis лишняя', () => {
    expect(lines(undefined)).toEqual([`${KIND} x: в polis нет`]);
    expect(new TasksDiff(listsOf(), [seenAs(KIND, full)]).lines()).toEqual([
      `${KIND} x: в polis лишняя`,
    ]);
  });

  it('вида в списках нет — дело не наше', () => {
    const lesson = seenAs('study.lesson', full);

    expect(new TasksDiff(listsOf(), [lesson]).lines()).toEqual([]);
  });
});
