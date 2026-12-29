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

/** Вводный текст окна строкой. */
const introOf = (
  myRole: CampaignAuthorRole,
  outcome: StudentOutcome,
  name: string | undefined,
  leftBy: StudentLeftBy | undefined,
): string =>
  profile
    .listIntro(new TextBuilder(), myRole, outcome, name, leftBy)
    .build()
    .map((fragment) => fragment.text)
    .join('');

/** Слово ухода записанного платформой и ушедшего сам — смысл текста, не дословно. */
const STOPPED = 'перестал';
const LEFT = 'покинул';

/** Тексты хаба и окна одной пары «роль — исход» при снимке `leftBy`. */
const textsOf = (
  myRole: CampaignAuthorRole,
  outcome: StudentOutcome,
  leftBy: StudentLeftBy | undefined,
): readonly string[] => [
  profile.hubCardText(myRole, outcome, NAME, leftBy),
  introOf(myRole, outcome, NAME, leftBy),
];

describe('окно судьбы — «перестал учиться»', () => {
  test.each([
    { role: 'mentor' as const, outcome: 'dropped' as const },
    { role: 'subject' as const, outcome: 'dropped' as const },
    { role: 'mentor' as const, outcome: 'never_started' as const },
  ])(
    'Э-2. $role, $outcome: записан платформой — в хабе и окне «перестал», без «покинул»',
    ({ role, outcome }) => {
      for (const text of textsOf(role, outcome, 'stopped')) {
        expect(text).toContain(STOPPED);
        expect(text).not.toContain(LEFT);
      }
    },
  );

  test.each([
    { role: 'mentor' as const, outcome: 'dropped' as const },
    { role: 'subject' as const, outcome: 'dropped' as const },
    { role: 'mentor' as const, outcome: 'never_started' as const },
  ])(
    'Э-2. $role, $outcome: ушёл сам и окно без снимка — прежний текст с «покинул»',
    ({ role, outcome }) => {
      const self = textsOf(role, outcome, 'self');

      expect(textsOf(role, outcome, undefined)).toEqual(self);
      for (const text of self) {
        expect(text).toContain(LEFT);
        expect(text).not.toContain(STOPPED);
      }
    },
  );

  test('Э-2. ментору в окне: второй абзац — прежний, имя подопечного только в первом (без косвенного падежа)', () => {
    const stopped = introOf('mentor', 'dropped', NAME, 'stopped');
    const self = introOf('mentor', 'dropped', NAME, 'self');

    expect(stopped.split(NAME)).toHaveLength(2);
    expect(stopped.slice(stopped.lastIndexOf('Школе'))).toBe(
      self.slice(self.lastIndexOf('Школе')),
    );
  });

  test('У-2. студент не начал — уход словом карточки задачи: сам — «покинул», записан платформой — «перестал»', () => {
    for (const text of textsOf('subject', 'never_started', 'self')) {
      expect(text).toContain(LEFT);
      expect(text).not.toContain(STOPPED);
    }
    for (const text of textsOf('subject', 'never_started', 'stopped')) {
      expect(text).toContain(STOPPED);
      expect(text).not.toContain(LEFT);
    }
  });

  test('Э-2. завершил — снимок ухода не влияет: тексты с именем, без слов ухода', () => {
    const stopped = textsOf('mentor', 'completed_passed', 'stopped');

    expect(stopped).toEqual(textsOf('mentor', 'completed_passed', undefined));
    for (const text of stopped) {
      expect(text).toContain(NAME);
      expect(text).not.toContain(STOPPED);
      expect(text).not.toContain(LEFT);
    }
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
      ...LEFT_BY.flatMap((leftBy) => textsOf(role, outcome, leftBy)),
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

  test.each([
    [
      'mentor',
      'Отзыв видят все в школе, к подопечному придёт уведомление об отзыве.',
    ],
    ['subject', 'Отзывы видят все в школе.'],
  ] as const)(
    'У-2. окно (%s) говорит, кто прочтёт, при любом исходе',
    (role, line) => {
      for (const outcome of OUTCOMES) {
        expect(introOf(role, outcome, NAME, undefined)).toContain(line);
      }
    },
  );
});
