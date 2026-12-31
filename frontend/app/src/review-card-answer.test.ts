import { describe, expect, test } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import type { StreamMember } from './review-card.types';
import { ReviewCardOfAnswer } from './review-card-answer';
import type { PersonAnswer } from './review-card-answer.types';
import { ReviewWorldPolis } from './review-card-world.test-kit';

// Карточка отзыва из записи `listPersonAnswers`: роли — из метки `as`, исход
// субъекта и день окончания учёбы — из `refs` круга, статус соученика — из
// состава потока, счёт «сколько ответило» — из записи. Чтений нет.

const STREAM = testUuid('поток');
const MENTOR = testUuid('ментор');
const SUBJECT = testUuid('студент');
const PEER = testUuid('соученик');
const STARTED = Date.UTC(2026, 9, 1, 5);
const SETTLED = Date.UTC(2026, 10, 18, 12);
const CLOSED = Date.UTC(2026, 10, 20, 12);

const TITLED = { title: 'JS Core — Поток 1', startDate: STARTED };
const NAMES = {
  nameOf: (uuid: string) =>
    new Map([
      [MENTOR, 'Алексей Ментор'],
      [SUBJECT, 'Иван Студент'],
      [PEER, 'Ольга Соученица'],
    ]).get(uuid),
};

/** Запись polis об адресате `about` — из круга, где ответили все. */
const answerAbout = (
  about: string,
  extra: Partial<PersonAnswer> = {},
  outcome: 'completed_passed' | 'dropped' = 'completed_passed',
): PersonAnswer => {
  const polis = new ReviewWorldPolis().with({
    ...{ streamId: STREAM, mentorId: MENTOR, subjectId: SUBJECT, outcome },
    ...{ classmateIds: [PEER], settledAt: SETTLED, closedAt: CLOSED },
    said: {
      [MENTOR]: { [SUBJECT]: 'Рос от занятия к занятию.' },
      [SUBJECT]: { [MENTOR]: 'Объясняет понятно.', [PEER]: 'Помогала всем.' },
    },
  });
  const [answer] = polis.listPersonAnswers({ personIds: [about] }).items;
  if (answer === undefined) throw new Error('записи нет');
  return { ...answer, ...extra };
};

describe('карточка отзыва из записи polis', () => {
  test('студент о менторе: исход — у автора, учёба — со старта до её конца', () => {
    const card = new ReviewCardOfAnswer(answerAbout(MENTOR));

    expect(card.needsMembers).toBe(false);
    expect(card.build(NAMES, TITLED)).toEqual({
      occasion: {
        label: 'Учёба закончена',
        stream: 'JS Core — Поток 1',
        mentor: 'Алексей Ментор',
        studiedFrom: STARTED,
        settledAt: SETTLED,
      },
      writtenAt: CLOSED - 60_000,
      author: {
        name: 'Иван Студент',
        role: 'student',
        status: 'completed_passed',
      },
      recipient: { name: 'Алексей Ментор', role: 'mentor' },
      text: 'Объясняет понятно.',
      ...{ asked: 1, answered: 1 },
      ...{ hasPast: false, isAboutMe: false, isMine: false },
      address: {
        roundId: testUuid('круг 0'),
        askedId: testUuid('круг 0, студент'),
        personId: MENTOR,
      },
    });
  });

  test('день отзыва — у сказанного, нет его — «Готово»', () => {
    const answer = answerAbout(MENTOR);
    const at = CLOSED - 86_400_000;
    const said = answer.said.map((one) => ({ ...one, at }));

    const dayOf = (one: PersonAnswer) =>
      new ReviewCardOfAnswer(one).build(NAMES, TITLED).writtenAt;
    expect(dayOf({ ...answer, said })).toBe(at);
    expect(dayOf(answer)).toBe(answer.finishedAt);
  });

  test('снят — без текста, с днём снятия; день написания прежний', () => {
    const answer = answerAbout(MENTOR);
    const said = answer.said.map(({ words: _, ...one }) => ({
      ...one,
      previous: [{ words: 'Объясняет понятно.', until: CLOSED }],
    }));

    const card = new ReviewCardOfAnswer({ ...answer, said }).build(
      NAMES,
      TITLED,
    );
    expect(card).not.toHaveProperty('text');
    expect(card).not.toHaveProperty('revisedAt');
    expect(card).toMatchObject({
      ...{ writtenAt: answer.finishedAt, takenBackAt: CLOSED, hasPast: true },
      author: { name: 'Иван Студент' },
    });
  });

  test('исправлен — день первого текста и день нынешнего', () => {
    const answer = answerAbout(MENTOR);
    const at = CLOSED + 86_400_000;
    const said = answer.said.map((one) => ({
      ...{ ...one, at },
      previous: [{ words: 'Было иначе.', until: at }],
    }));

    const card = new ReviewCardOfAnswer({ ...answer, said }).build(
      NAMES,
      TITLED,
    );
    expect(card).toMatchObject({
      ...{ writtenAt: answer.finishedAt, revisedAt: at, hasPast: true },
      text: 'Объясняет понятно.',
    });
    expect(card).not.toHaveProperty('takenBackAt');
  });

  test('своё слово адресата: стоит, исправлено, снято', () => {
    const wordOf = (ownWord: NonNullable<PersonAnswer['ownWord']>) => {
      const card = new ReviewCardOfAnswer(answerAbout(MENTOR, { ownWord }));
      const { ownWord: shown, hasPast } = card.build(NAMES, TITLED);
      return { ...shown, hasPast };
    };
    const at = CLOSED + 1;
    const previous = [{ text: 'Было', at: CLOSED, until: at }];

    expect(wordOf({ text: 'Спасибо', at })).toEqual({
      ...{ text: 'Спасибо', at, isRevised: false, hasPast: false },
    });
    expect(wordOf({ text: 'Спасибо', at, previous })).toEqual({
      ...{ text: 'Спасибо', at, isRevised: true, hasPast: true },
    });
    expect(wordOf({ at: CLOSED, erasedAt: at, previous })).toEqual({
      ...{ at, isRevised: true, hasPast: true },
    });
  });

  test('обо мне — только адресату, мой — только автору', () => {
    const seenBy = (viewerId?: string) => {
      const card = new ReviewCardOfAnswer(answerAbout(MENTOR), viewerId);
      const { isAboutMe, isMine } = card.build(NAMES, TITLED);
      return { isAboutMe, isMine };
    };

    expect(seenBy(MENTOR)).toEqual({ isAboutMe: true, isMine: false });
    expect(seenBy(SUBJECT)).toEqual({ isAboutMe: false, isMine: true });
    expect(seenBy()).toEqual({ isAboutMe: false, isMine: false });
  });

  test('автор без учётки — отзыв не становится «моим» у гостя', () => {
    const answer = answerAbout(MENTOR, { author: { name: 'Иван' } });

    expect(new ReviewCardOfAnswer(answer).build(NAMES, TITLED).isMine).toBe(
      false,
    );
  });

  test('о себе самом — «мой», но не «обо мне»', () => {
    const answer = answerAbout(MENTOR, { author: { personId: MENTOR } });
    const card = new ReviewCardOfAnswer(answer, MENTOR);

    expect(card.build(NAMES, TITLED)).toMatchObject({
      ...{ isAboutMe: false, isMine: true },
    });
  });

  test('ментор об ушедшем студенте: исход — у адресата, повод — уход', () => {
    const card = new ReviewCardOfAnswer(
      answerAbout(SUBJECT, {}, 'dropped'),
    ).build(NAMES, TITLED);

    expect(card.occasion.label).toBe('Уход из потока');
    expect(card.author).toEqual({ name: 'Алексей Ментор', role: 'mentor' });
    expect(card.recipient).toEqual({
      name: 'Иван Студент',
      role: 'student',
      status: 'dropped',
    });
  });

  test('о соученике: его статус — из состава потока, не из исхода автора', () => {
    const card = new ReviewCardOfAnswer(answerAbout(PEER));
    const member: StreamMember = {
      ...{ studentId: testUuid('запись'), userId: PEER, status: 'active' },
      ...{ neverStarted: false, inProgress: true },
    };

    expect(card.needsMembers).toBe(true);
    expect(card.build(NAMES, TITLED, [member]).recipient).toEqual({
      name: 'Ольга Соученица',
      role: 'student',
      status: 'studying',
    });
    expect(
      card.build(NAMES, TITLED, [{ ...member, neverStarted: true }]).recipient
        .status,
    ).toBe('never_started');
    expect(card.build(NAMES, TITLED).recipient.status).toBeUndefined();
  });

  test('сколько спросили и сколько ответило — числами записи', () => {
    const { asked, answered } = new ReviewCardOfAnswer(
      answerAbout(MENTOR, { asked: 2, answered: 1 }),
    ).build(NAMES, TITLED);

    expect({ asked, answered }).toEqual({ asked: 2, answered: 1 });
  });

  test('дня окончания в круге нет — карточка без срока учёбы', () => {
    const answer = answerAbout(MENTOR);
    const { occasion } = new ReviewCardOfAnswer({
      ...answer,
      refs: { ...answer.refs, settledAt: 'вчера' },
    }).build(NAMES, TITLED);

    expect(occasion).toEqual({
      label: 'Учёба закончена',
      stream: 'JS Core — Поток 1',
      mentor: 'Алексей Ментор',
    });
  });

  test('учёба кончилась раньше старта потока — только её конец', () => {
    const { occasion } = new ReviewCardOfAnswer(answerAbout(MENTOR)).build(
      NAMES,
      { ...TITLED, startDate: SETTLED + 1 },
    );

    expect(occasion.studiedFrom).toBeUndefined();
    expect(occasion.settledAt).toBe(SETTLED);
  });

  test('refs не прочлись — слова, роли и имена видны, статуса и ментора нет', () => {
    const card = new ReviewCardOfAnswer(answerAbout(MENTOR, { refs: {} }));

    expect(card.people).toEqual([SUBJECT, MENTOR]);
    const { occasion, author, text } = card.build(NAMES, TITLED);
    expect(occasion).toEqual({
      label: 'Учёба закончена',
      stream: 'JS Core — Поток 1',
    });
    expect(author).toEqual({ name: 'Иван Студент', role: 'student' });
    expect(text).toBe('Объясняет понятно.');
  });

  test('автора в сервисе людей нет — имя, как его назвал записавший', () => {
    const card = new ReviewCardOfAnswer(
      answerAbout(MENTOR, { author: { name: 'Мама Ивана' } }),
    );

    expect(card.people).toEqual([MENTOR]);
    expect(card.build(NAMES, TITLED).author.name).toBe('Мама Ивана');
  });

  test('имена — одним чтением: автор, адресат и ментор без повторов', () => {
    expect(new ReviewCardOfAnswer(answerAbout(PEER)).people).toEqual([
      SUBJECT,
      PEER,
      MENTOR,
    ]);
    expect(new ReviewCardOfAnswer(answerAbout(MENTOR)).people).toEqual([
      SUBJECT,
      MENTOR,
    ]);
  });
});
