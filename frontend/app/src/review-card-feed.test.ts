import { describe, expect, test } from 'bun:test';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { CoreErrors, err } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { ReadStub } from 'dmg-ui/testing';
import { ReviewCardFeed } from './review-card-feed';
import { ReviewWorldPolis } from './review-card-world.test-kit';

// Лента отзывов по одному: отбор всегда со школьными полисами потоков, одна
// карточка — одно чтение, номер за концом — ещё одно. Молчание polis — отказ у
// карточки и признак у числа, но никогда не «отзывов нет».

const STREAM = testUuid('поток');
const OTHER = testUuid('другой поток');
const MENTOR = testUuid('ментор');
const POLIS = streamPolisOf(STREAM);
const DAY = 86_400_000;
const START = Date.UTC(2026, 10, 1);

const silent = () => err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'p' }));

/** Поток, где о менторе написали `count` студентов: каждый круг на день позже. */
const streamOf = (count: number) => {
  const polis = new ReviewWorldPolis();
  for (let n = 0; n < count; n++) {
    const subjectId = testUuid(`студент ${n}`);
    polis.with({
      ...{ streamId: STREAM, mentorId: MENTOR, subjectId },
      closedAt: START + n * DAY,
      said: {
        [subjectId]: { [MENTOR]: `о менторе ${n}` },
        [MENTOR]: { [subjectId]: `о студенте ${n}` },
      },
    });
  }
  return polis;
};

const aboutMentor = {
  ...{ personIds: [MENTOR], polisIds: [POLIS] },
  asCodes: ['mentor'],
} as const;

const wordsOf = (shown: Awaited<ReturnType<ReviewCardFeed['at']>>) =>
  shown.ok ? shown.value.answer?.said[0]?.words : undefined;

describe('карточка по номеру', () => {
  test('новые сверху; карточка — одно чтение с отбором ленты', async () => {
    const polis = streamOf(3);
    const shown = await new ReviewCardFeed(polis.read, aboutMentor).at(0);

    expect(wordsOf(shown)).toBe('о менторе 2');
    expect(shown).toMatchObject({ value: { index: 0, total: 3 } });
    expect(polis.calls).toEqual([
      {
        uc: 'listPersonAnswers',
        input: { ...aboutMentor, offset: 0, limit: 1 },
      },
    ]);
  });

  test('51 отзыв: листая, каждый встречаешь ровно один раз', async () => {
    const polis = streamOf(51);
    const feed = new ReviewCardFeed(polis.read, aboutMentor);
    const seen: (string | undefined)[] = [];
    for (let page = 0; page < 51; page++) {
      seen.push(wordsOf(await feed.at(page)));
    }

    expect(seen).toEqual(
      Array.from({ length: 51 }, (_, n) => `о менторе ${50 - n}`),
    );
    expect(polis.calls).toHaveLength(51);
  });

  test('номер за концом — последний отзыв, вторым чтением', async () => {
    const polis = streamOf(3);
    const shown = await new ReviewCardFeed(polis.read, aboutMentor).at(40);

    expect(wordsOf(shown)).toBe('о менторе 0');
    expect(shown).toMatchObject({ value: { index: 2, total: 3 } });
    expect(polis.calls).toHaveLength(2);
  });

  test('отзывов нет — пусто одним чтением', async () => {
    const polis = streamOf(0);

    expect(await new ReviewCardFeed(polis.read, aboutMentor).at(5)).toEqual({
      ok: true,
      value: { index: 0, total: 0 },
    });
    expect(polis.calls).toHaveLength(1);
  });

  test('спрашивать не о ком или негде — пусто без чтения', async () => {
    const polis = streamOf(3);
    const nobody = { ...aboutMentor, personIds: [] };
    const nowhere = { ...aboutMentor, polisIds: [] };

    for (const about of [nobody, nowhere]) {
      const feed = new ReviewCardFeed(polis.read, about);
      expect(await feed.at(0)).toMatchObject({ value: { total: 0 } });
      expect(await feed.count()).toEqual({ reviews: 0 });
    }
    expect(polis.calls).toEqual([]);
  });

  test('polis молчит — отказ, а не пустая лента', async () => {
    const stub = new ReadStub().answer(ListPersonAnswersUcDef, silent());

    expect(
      await new ReviewCardFeed(stub.read, aboutMentor).at(0),
    ).toMatchObject({ ok: false, error: { code: 'SERVICE_UNAVAILABLE' } });
  });
});

describe('число отзывов', () => {
  test('только о той роли и в тех потоках, о которых спросили', async () => {
    // Ментор этого потока учился в другом: там о нём писали как о студенте.
    const teacher = testUuid('другой ментор');
    const polis = streamOf(3).with({
      ...{ streamId: OTHER, mentorId: teacher, subjectId: MENTOR },
      ...{ closedAt: START + 90 * DAY },
      said: { [teacher]: { [MENTOR]: 'как о студенте' } },
    });
    const both = [POLIS, streamPolisOf(OTHER)];
    const countOf = (
      asCodes: readonly ('mentor' | 'student')[],
      polisIds: string[],
    ) =>
      new ReviewCardFeed(polis.read, {
        ...{ personIds: [MENTOR], polisIds, asCodes },
      }).count();

    expect(await countOf(['mentor'], both)).toEqual({ reviews: 3 });
    expect(await countOf(['student'], both)).toEqual({ reviews: 1 });
    expect(await countOf(['student'], [POLIS])).toEqual({ reviews: 0 });
    expect(polis.calls).toHaveLength(3);
  });

  test('снятый отзыв не написан: в числе его нет, а в ленте он остаётся', async () => {
    const subjectId = testUuid('студент, снявший отзыв');
    const polis = streamOf(2).with({
      ...{ streamId: STREAM, mentorId: MENTOR, subjectId },
      closedAt: START + 9 * DAY,
      said: { [subjectId]: { [MENTOR]: 'снятый' } },
      takenBack: { [subjectId]: [MENTOR] },
    });
    const feed = new ReviewCardFeed(polis.read, aboutMentor);

    expect(await feed.count()).toEqual({ reviews: 2 });
    const shown = await feed.at(0);
    expect(shown).toMatchObject({ value: { index: 0, total: 3 } });
    expect(wordsOf(shown)).toBeUndefined();
  });

  test('отзывов больше страницы polis — считает до последней', async () => {
    const polis = streamOf(120);

    expect(await new ReviewCardFeed(polis.read, aboutMentor).count()).toEqual({
      reviews: 120,
    });
    expect(polis.calls).toHaveLength(3);
  });

  test('polis молчит — признак, что число не получено', async () => {
    const stub = new ReadStub().answer(ListPersonAnswersUcDef, silent());

    expect(await new ReviewCardFeed(stub.read, aboutMentor).count()).toEqual({
      ...{ reviews: 0, reviewsSilent: true },
    });
  });
});
