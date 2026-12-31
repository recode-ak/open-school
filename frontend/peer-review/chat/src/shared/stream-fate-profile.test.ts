import { describe, expect, test } from 'bun:test';
import type {
  CampaignAuthorRole,
  StudentLeftBy,
  StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import { TextBuilder } from 'dmg-ui/chat-ui';
import { StreamFateProfile } from './stream-fate-profile';

// Тексты окна судьбы о том, как кончилась учёба, в хабе и окне отзывов:
// записанному платформой («перестал учиться», `leftBy: 'stopped'`) — свои
// слова у ментора и студента; ушедшему сам и окну без снимка — прежние.
// «Не начал» у студента — как есть при любом инициаторе. Здесь — смысл
// (какое слово ухода, тот ли текст); дословно тексты держат снимки превью
// (`reviewHub` и `reviewCampaign`, примеры `stopped`, `mentorStopped`).

const NAME = 'Иван Студентов';
const profile = new StreamFateProfile();

/** Слово ухода записанного платформой и ушедшего сам — смысл текста, не дословно. */
const STOPPED = 'перестал';
const LEFT = 'покинул';

/** Текст хаба и окна одной пары «роль — исход» при снимке `leftBy`. */
const cardOf = (
  myRole: CampaignAuthorRole,
  outcome: StudentOutcome,
  leftBy: StudentLeftBy | undefined,
): string => profile.hubCardText(myRole, outcome, NAME, leftBy);

describe('окно судьбы — «перестал учиться»', () => {
  test.each([
    { role: 'mentor' as const, outcome: 'dropped' as const },
    { role: 'subject' as const, outcome: 'dropped' as const },
    { role: 'mentor' as const, outcome: 'never_started' as const },
  ])(
    'Э-2. $role, $outcome: записан платформой — в хабе и окне «перестал», без «покинул»',
    ({ role, outcome }) => {
      const text = cardOf(role, outcome, 'stopped');

      expect(text).toContain(STOPPED);
      expect(text).not.toContain(LEFT);
    },
  );

  test.each([
    { role: 'mentor' as const, outcome: 'dropped' as const },
    { role: 'subject' as const, outcome: 'dropped' as const },
    { role: 'mentor' as const, outcome: 'never_started' as const },
  ])(
    'Э-2. $role, $outcome: ушёл сам и окно без снимка — прежний текст с «покинул»',
    ({ role, outcome }) => {
      const self = cardOf(role, outcome, 'self');

      expect(cardOf(role, outcome, undefined)).toEqual(self);
      expect(self).toContain(LEFT);
      expect(self).not.toContain(STOPPED);
    },
  );

  test('У-2. студент не начал — уход словом карточки задачи: сам — «покинул», записан платформой — «перестал»', () => {
    const self = cardOf('subject', 'never_started', 'self');
    const stopped = cardOf('subject', 'never_started', 'stopped');

    expect(self).toContain(LEFT);
    expect(self).not.toContain(STOPPED);
    expect(stopped).toContain(STOPPED);
    expect(stopped).not.toContain(LEFT);
  });

  test('Э-2. завершил — снимок ухода не влияет: тексты с именем, без слов ухода', () => {
    const stopped = cardOf('mentor', 'completed_passed', 'stopped');

    expect(stopped).toEqual(cardOf('mentor', 'completed_passed', undefined));
    expect(stopped).toContain(NAME);
    expect(stopped).not.toContain(STOPPED);
    expect(stopped).not.toContain(LEFT);
  });
});

/** Строки ввода отзыва для пары «кто — кому» строкой. */
const promptOf = (
  myRole: CampaignAuthorRole,
  recipientRole: 'mentor' | 'student',
  outcome: StudentOutcome,
): string =>
  profile
    .askPrompt(new TextBuilder(), {
      myRole,
      recipientRole,
      name: NAME,
      subjectOutcome: outcome,
    })
    .build()
    .map((fragment) => fragment.text)
    .join('');

const OUTCOMES: readonly StudentOutcome[] = [
  'completed_passed',
  'completed_not_passed',
  'dropped',
  'never_started',
];
const LEFT_BY: readonly (StudentLeftBy | undefined)[] = [
  'self',
  'stopped',
  undefined,
];

/** Все тексты профиля по всем парам «роль — исход» и снимкам ухода. */
const allTexts = (): readonly string[] =>
  (['mentor', 'subject'] as const).flatMap((role) =>
    OUTCOMES.flatMap((outcome) => [
      ...LEFT_BY.map((leftBy) => cardOf(role, outcome, leftBy)),
      ...(role === 'mentor'
        ? [promptOf(role, 'student', outcome)]
        : [
            promptOf(role, 'student', outcome),
            promptOf(role, 'mentor', outcome),
          ]),
    ]),
  );

describe('окно судьбы — голос приглашений', () => {
  test.each([
    '(а)',
    'выдай',
    'Выдай',
    'покинул обучение',
    'завершил обучение',
    'не начал обучение',
    'забросил',
    `подопечный ${NAME}`,
    `Подопечный ${NAME}`,
  ])('У-2. ни один текст хаба, окна и ввода не говорит «%s»', (word) => {
    for (const text of allTexts()) expect(text).not.toContain(word);
  });
});
