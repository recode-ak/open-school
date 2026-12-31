import { describe, expect, test } from 'bun:test';
import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { CoreErrors, err } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { ReadStub } from 'dmg-ui/testing';
import { ReviewCardRounds } from './review-card-rounds';
import { ReviewWorldPolis } from './review-card-world.test-kit';

// Есть ли отзывы у потока и открыт ли у человека круг — по `listRounds`, всегда
// с приложением школы. Молчание polis — признак, а не «отзывов нет».

const STREAM = testUuid('поток');
const MENTOR = testUuid('ментор');
const STUDENT = testUuid('студент');
const POLIS = streamPolisOf(STREAM);
const CLOSED = Date.UTC(2026, 10, 20);

const study = { streamId: STREAM, mentorId: MENTOR, subjectId: STUDENT };
const silentStub = () =>
  new ReadStub().answer(
    ListRoundsUcDef,
    err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
  );

describe('отзывы потока', () => {
  test('в закрытом круге о ком-то сказали — отзывы есть, одно чтение', async () => {
    const polis = new ReviewWorldPolis().with({
      ...{ ...study, closedAt: CLOSED },
      said: { [MENTOR]: { [STUDENT]: 'Молодец.' } },
    });

    expect(await new ReviewCardRounds(polis.read).toldIn(POLIS)).toEqual({
      hasReviews: true,
    });
    expect(polis.calls).toEqual([
      {
        uc: 'listRounds',
        input: {
          ...{ app: 'open-school', polisIds: [POLIS], open: false },
          ...{ offset: 0, limit: 50 },
        },
      },
    ]);
  });

  test('круг открыт или в нём промолчали — отзывов нет', async () => {
    const polis = new ReviewWorldPolis()
      .with({ ...study, said: { [MENTOR]: { [STUDENT]: 'Черновик.' } } })
      .with({ ...study, closedAt: CLOSED });

    expect(await new ReviewCardRounds(polis.read).toldIn(POLIS)).toEqual({
      hasReviews: false,
    });
  });

  test('отзыв есть только в старом круге — найден на следующей странице', async () => {
    const polis = new ReviewWorldPolis().with({
      ...{ ...study, closedAt: CLOSED },
      said: { [STUDENT]: { [MENTOR]: 'Спасибо.' } },
    });
    for (let n = 0; n < 50; n++) polis.with({ ...study, closedAt: CLOSED + n });

    expect(await new ReviewCardRounds(polis.read).toldIn(POLIS)).toEqual({
      hasReviews: true,
    });
    expect(polis.calls).toHaveLength(2);
  });

  test('персональный круг не в счёт', async () => {
    const polis = new ReviewWorldPolis().with({
      ...{ ...study, closedAt: CLOSED, personal: true },
      said: { [MENTOR]: { [STUDENT]: 'Личное.' } },
    });

    expect(await new ReviewCardRounds(polis.read).toldIn(POLIS)).toEqual({
      hasReviews: false,
    });
  });

  test('чужое приложение и чужой поток не в счёт', async () => {
    const said = { [MENTOR]: { [STUDENT]: 'Молодец.' } };
    const polis = new ReviewWorldPolis()
      .with({ ...study, closedAt: CLOSED, said, app: 'hub' })
      .with({
        ...{ ...study, streamId: testUuid('другой поток') },
        ...{ closedAt: CLOSED, said },
      });

    expect(await new ReviewCardRounds(polis.read).toldIn(POLIS)).toEqual({
      hasReviews: false,
    });
  });

  test('polis молчит — отзывы не получены', async () => {
    const { read } = silentStub();

    expect(await new ReviewCardRounds(read).toldIn(POLIS)).toEqual({
      ...{ hasReviews: false, reviewsSilent: true },
    });
  });
});

describe('дверь к своим отзывам', () => {
  test('ментор, который сам учится: у каждой роли свой круг', async () => {
    // STUDENT ведёт другой поток, в этом — учится; открыт только круг учёбы.
    const polis = new ReviewWorldPolis().with(study).with({
      ...{ streamId: testUuid('его поток'), mentorId: STUDENT },
      ...{ subjectId: testUuid('его студент'), closedAt: CLOSED },
    });
    const rounds = new ReviewCardRounds(polis.read);

    expect(await rounds.openFor(STUDENT, 'student')).toEqual({
      hasReviews: true,
    });
    expect(await rounds.openFor(STUDENT, 'mentor')).toEqual({
      hasReviews: false,
    });
    expect(await rounds.openFor(MENTOR, 'mentor')).toEqual({
      hasReviews: true,
    });
    expect(polis.calls).toHaveLength(3);
    expect(polis.calls[0]).toEqual({
      uc: 'listRounds',
      input: {
        ...{ app: 'open-school', askedPersonId: STUDENT, open: true },
        ...{ offset: 0, limit: 50 },
      },
    });
  });

  test('анкета курса — тоже круг школы, но двери отзывов не даёт', async () => {
    const [round] = new ReviewWorldPolis()
      .with(study)
      .listRounds({ askedPersonId: STUDENT }).items;
    if (round === undefined) throw new Error('круга нет');
    const { refs: _, ...course } = round;
    const { read } = new ReadStub().answer(ListRoundsUcDef, {
      ok: true,
      value: { items: [course], total: 1 },
    });

    expect(
      await new ReviewCardRounds(read).openFor(STUDENT, 'student'),
    ).toEqual({ hasReviews: false });
  });

  test('polis молчит — двери нет, отзывы не получены', async () => {
    const { read } = silentStub();

    expect(
      await new ReviewCardRounds(read).openFor(STUDENT, 'student'),
    ).toEqual({ hasReviews: false, reviewsSilent: true });
  });
});
