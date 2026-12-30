import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { StreamHoldsDqs } from './stream-holds.dqs';
import type { PolisTask } from './stream-holds.types';

const NOW = Date.UTC(2026, 11, 29, 10);
const HOUR = 3_600_000;
const [ANNA, BORIS] = [testUuid(1), testUuid(2)];

type App = NonNullable<PolisTask['app']>;

const task = (
  kind: string,
  {
    personIds = [],
    closedAt,
    ...app
  }: Partial<App> & {
    readonly personIds?: readonly string[];
    readonly closedAt?: number;
  } = {},
): PolisTask => ({
  text: kind,
  app: { name: 'open-school', kind, key: kind, ...app },
  people: personIds.map((personId) => ({ person: { personId } })),
  ...(closedAt !== undefined && { closed: { at: closedAt } }),
});
const review = (expiresAt: number, personIds: readonly string[] = [ANNA]) =>
  task('peer-review.studentReview', { expiresAt, personIds });
const COMPLETABLE = task('stream.completable');
const LESSON = task('study.lesson');
/** Задача, которую поставил человек. */
const BY_HAND: PolisTask = { text: 'Сдать отчёт' };

const holds = (...tasks: readonly PolisTask[]) =>
  new StreamHoldsDqs(tasks, NOW);

describe('StreamHoldsDqs — что держит полис потока', () => {
  it('пусто, закрытое и урок ушедшего — не держат', () => {
    const free = holds(task('stream.outcomeDue', { closedAt: NOW }), LESSON);

    expect(free.isHeld()).toBeFalse();
    expect(free.isEmpty()).toBeTrue();
    expect(free.closing()).toEqual([]);
  });

  it('«Завершить поток» и истёкшее не держат: их закрывает само завершение', () => {
    const last = holds(COMPLETABLE, review(NOW));

    expect(last.isHeld()).toBeFalse();
    expect(last.closing()).toEqual([
      {
        kind: 'stream.completable',
        key: 'stream.completable',
        outcome: 'done',
      },
      {
        kind: 'peer-review.studentReview',
        key: 'peer-review.studentReview',
        outcome: 'expired',
      },
    ]);
  });

  it.each(['peer-review.ended', 'peer-review.left'])(
    'задача круга %s с вышедшим сроком держит: закроет её polis, а не школа',
    (kind) => {
      const held = holds(
        COMPLETABLE,
        task(kind, { expiresAt: NOW - HOUR, personIds: [ANNA] }),
      );

      expect(held.isHeld()).toBeTrue();
      expect(held.closing()).toMatchObject([{ kind: 'stream.completable' }]);
      expect(held.reviews()).toEqual({ personIds: [ANNA] });
    },
  );

  it('пусто — только без «Завершить поток» и уроков: истёкшее ещё закроют', () => {
    expect(holds(COMPLETABLE, LESSON).isEmpty()).toBeTrue();
    expect(holds(review(NOW)).isEmpty()).toBeFalse();
    expect(holds(BY_HAND).isEmpty()).toBeFalse();
  });

  it('держат одни отзывы — кого ждём, без повторов, и последний срок', () => {
    const held = holds(
      COMPLETABLE,
      review(NOW + HOUR, [ANNA]),
      review(NOW + 2 * HOUR, [BORIS, ANNA]),
      review(NOW, [testUuid(3)]),
    );

    expect(held.isHeld()).toBeTrue();
    expect(held.reviews()).toEqual({
      personIds: [ANNA, BORIS],
      until: NOW + 2 * HOUR,
    });
  });

  it('отказавшегося не ждём; срока нет у одного — его нет и у всех', () => {
    const held = holds(
      {
        ...review(NOW + HOUR),
        people: [
          { person: { personId: ANNA }, declinedAt: NOW },
          { person: { personId: BORIS } },
        ],
      },
      task('peer-review.mentorReview', { personIds: [BORIS] }),
    );

    expect(held.reviews()).toEqual({ personIds: [BORIS] });
  });

  it.each([
    ['дело школы', task('stream.outcomeDue')],
    ['задача человека', BY_HAND],
    ['дело другого приложения', task('peer-review.x', { name: 'other' })],
  ])('кроме отзывов держит %s — это не только отзывы', (_, other) => {
    const held = holds(review(NOW + HOUR), other);

    expect(held.isHeld()).toBeTrue();
    expect(held.reviews()).toBeUndefined();
    expect(held.others()).toEqual([other.text]);
  });

  it('последнее закрытие — без «Завершить поток» и уроков; закрытого нет — нет', () => {
    const at = holds(
      task('stream.outcomeDue', { closedAt: NOW - 3 * HOUR }),
      { ...BY_HAND, closed: { at: NOW - 2 * HOUR } },
      task('stream.completable', { closedAt: NOW - HOUR }),
      task('study.lesson', { closedAt: NOW - HOUR }),
    );

    expect(at.lastClosedAt()).toBe(NOW - 2 * HOUR);
    expect(holds(COMPLETABLE).lastClosedAt()).toBeUndefined();
  });
});
