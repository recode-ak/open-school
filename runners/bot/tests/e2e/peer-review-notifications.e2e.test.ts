import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  CreateReviewUcDef,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';
import type { TestApp } from '../helpers/test-app';
import { type UiChatPerson, UiChatWorld } from '../helpers/ui-chat-world';
import { waitUntil } from '../helpers/wait-until';

// Уведомления отзывов на сборке `OpenSchoolBot` (мир `core-education`):
// - Д (окно отзывов субъекту): итог Марины → ER открывает кампанию →
//   приглашение → ссылка → кампания беседы от имени Марины, три адресата;
// - Д (окно отзывов ментору): то же приглашение ментору → кампания с одним
//   адресатом;
// - Д (новый отзыв): `createReview` → адресату «новый отзыв» → ссылка →
//   отзывы потока с текстом и автором.
// Граница: тексты по исходам и подписи автора — снимки и коды уведомлений
// (`frontend/peer-review`); повтор судьбы, недоступный состав потока — ER
// `create-student-campaign`; нет профиля, нет потока, нет собеседника —
// коды уведомлений и пакет `dmg-ui`; приглашение ментору на уход студента —
// `mentoring.e2e.test.ts`.

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const STREAM_TITLE = 'JS Core — Поток 2';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись студента Марины в потоке
const SUBJECT_TG = 1007; // «Марина» — субъект новой кампании
const SUBJECT_USER_ID = '77777777-7777-4777-8777-777777777777';
const MENTOR_TG = 1004; // «Алексей» — ментор потока и адресат
const MENTOR_USER_ID = '44444444-4444-4444-4444-444444444444';

const INVITE_LINK = 'Окно отзывов';
const REVIEWS_LINK = '💬 Отзывы потока';
const NEW_REVIEW = 'У тебя новый отзыв';
/** Шапка приглашения окна отзывов. */
const INVITE_TITLE = 'Отзывы по потоку';

const REVIEW_TEXT = 'Ментор объяснял терпеливо и по делу.';

/** Кнопка итога студенту («Что дальше?» из `streams`): к приглашению на итог приходит и она. */
const WHAT_NEXT = '🤔 Что дальше?';

/** Дошли оба сообщения на итог: приглашение окна отзывов и итог модуля. */
const outcomeArrived = (person: {
  lines(): readonly {
    text: string;
    keyboard: readonly (readonly { text: string }[])[];
  }[];
}) =>
  person.lines().some((line) => line.text.includes(INVITE_TITLE)) &&
  person
    .lines()
    .some((line) => line.keyboard.flat().some((b) => b.text === WHAT_NEXT));

/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

/** Строка чата с текстом `marker`; нет — ошибка. */
const lineWith = (person: Pick<UiChatPerson, 'lines'>, marker: string) => {
  const line = person.lines().find((l) => l.text.includes(marker));
  if (line === undefined) throw new Error(`нет строки «${marker}»`);
  return line;
};

/**
 * Марина завершила поток: ER открывает окно, приглашения уходят субъекту и ментору.
 * Запись Марины в мире уже `advanced`, а `completed` публикуется только при
 * первой постановке исхода — перед итогом возвращаем запись в учёбу в копии
 * стенда.
 */
const completeMarina = async (app: TestApp) => {
  await makeStudentActive(app, STUDENT_ID);
  return completeStudent(app, {
    callerTelegramId: MENTOR_TG,
    streamId: STREAM_ID,
    studentId: STUDENT_ID,
    outcome: 'advanced',
  });
};

/** Кампания субъекта в потоке — после того как ER её создал. */
async function campaignOf(
  app: TestApp,
  subjectId: string,
  streamId = STREAM_ID,
) {
  await waitUntil(
    async () =>
      (await app.reviewCampaignRepo.findBySubject(streamId, subjectId)) !==
      undefined,
  );
  const campaign = await app.reviewCampaignRepo.findBySubject(
    streamId,
    subjectId,
  );
  if (campaign === undefined) throw new Error('кампания не создана');
  return campaign;
}

/** Первая запись отзыва `authorTg` → `recipientId` через `dispatch`: событие `created` — от агрегата. */
async function writeReview(
  app: TestApp,
  args: {
    authorTg: number;
    campaignId: string;
    recipientId: string;
    text: string;
  },
): Promise<void> {
  const author = await app.userByTelegramId(args.authorTg);
  expectOk(
    await app.apiApp.dispatch(
      PeerReviewModuleDef,
      CreateReviewUcDef.command({
        campaignId: args.campaignId,
        recipientId: args.recipientId,
        text: args.text,
      }),
      author,
      testTrace(),
    ),
  );
}

/** Подписи кнопок сообщения. */
const labelsOfLine = (line: {
  keyboard: readonly (readonly { text: string }[])[];
}) => line.keyboard.flat().map((button) => button.text);

describe('приглашения окна отзывов (UiChatWorld)', () => {
  let world: UiChatWorld;

  beforeEach(async () => {
    world = await UiChatWorld.create('pr-invite-chat');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('ссылка субъекта — кампания: «О ком расскажешь?», три адресата', async () => {
    const subject = world.person(SUBJECT_TG);
    await completeMarina(world.app);
    await waitUntil(() => outcomeArrived(subject));
    await Bun.sleep(QUIET_MS);

    await subject.press(INVITE_LINK);

    // Кампания открывается в сообщении приглашения, а не в последнем чата.
    const campaign = lineWith(subject, 'О ком расскажешь?');
    expect(campaign.text).toContain(STREAM_TITLE);
    const rows = labelsOfLine(campaign).filter(
      (label) =>
        label.startsWith('Одногруппник — ') || label.startsWith('Ментор — '),
    );
    expect(rows).toHaveLength(3);
    for (const name of ['Андрей', 'Олег', 'Алексей'])
      expect(rows.some((label) => label.endsWith(name))).toBe(true);
  });

  test('ссылка ментора — кампания с одним адресатом: подопечным', async () => {
    const mentor = world.person(MENTOR_TG);
    await completeMarina(world.app);
    // «📋 Новое дело» об отзыве (Т3 Ф6) приходит вперегонки с приглашением —
    // ждём именно приглашение.
    await waitUntil(() =>
      mentor.lines().some((line) => labelsOfLine(line).includes(INVITE_LINK)),
    );

    await mentor.press(INVITE_LINK);

    expect(mentor.place().text).toContain(STREAM_TITLE);
    expect(mentor.place().text).toContain('О ком расскажешь?');
    expect(mentor.labels().filter((label) => label.includes(' — '))).toEqual([
      'Студент — Марина',
    ]);
  });
});

describe('новый отзыв (UiChatWorld)', () => {
  let world: UiChatWorld;

  beforeEach(async () => {
    world = await UiChatWorld.create('pr-review-chat');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Окно Марины открыто: кампания записана ER (приглашения здесь не проверяем). */
  async function openWindow(): Promise<string> {
    await completeMarina(world.app);
    return (await campaignOf(world.app, SUBJECT_USER_ID)).uuid;
  }

  const noticesOf = (tg: number) =>
    world
      .person(tg)
      .lines()
      .filter((line) => line.text.includes(NEW_REVIEW));

  test('нажатие ссылки — отзывы потока: текст отзыва и подпись автора', async () => {
    const campaignId = await openWindow();
    await writeReview(world.app, {
      authorTg: SUBJECT_TG,
      campaignId,
      recipientId: MENTOR_USER_ID,
      text: REVIEW_TEXT,
    });
    const mentor = world.person(MENTOR_TG);
    await waitUntil(() => noticesOf(MENTOR_TG).length > 0);

    await mentor.press(REVIEWS_LINK);

    expect(mentor.place().text).toContain('💬 Отзывы');
    expect(mentor.place().text).toContain(STREAM_TITLE);
    expect(mentor.place().text).toContain(REVIEW_TEXT);
    expect(mentor.place().text).toContain('Марина');
    expect(mentor.place().text).toContain('Алексей');
    expect(mentor.labels()).toContain('⬅️ К потоку');
  });
});
