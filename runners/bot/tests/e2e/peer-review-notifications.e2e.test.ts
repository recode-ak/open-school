import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  CreateReviewUcDef,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type { SchoolWorld } from '../helpers/open-school-world.types';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';
import type { TestApp } from '../helpers/test-app';

// Уведомление отзывов на сборке `OpenSchoolBot` (мир `core-education`):
// - Д (новый отзыв): `createReview` → адресату «новый отзыв» → ссылка →
//   отзывы потока с текстом и автором.
// - Е-1 (замена текста): автор переписал отзыв другим текстом → адресату
//   «Отзыв о тебе переписан» → ссылка → карточка с новым текстом. Тот же
//   текст события не даёт — `review.ar.test.ts` (Д-1) и
//   `create-review.uc.test.ts` (Д-2): счёт уведомлений в чате это не ловит.
// Окно отзывов открыто — задачи отзывов в «Моих задачах», а не приглашения:
// путь субъекта и ментора от «Новой задачи» до записи —
// `outcome-reviews.e2e.test.ts` (Е-2, Е-3).
// Граница: подписи автора — снимки и код уведомления (`frontend/peer-review`);
// повтор судьбы, недоступный состав потока — ER `create-student-campaign`;
// нет профиля, нет потока, нет собеседника — код уведомления и пакет
// `dmg-ui`.

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const STREAM_TITLE = 'JS Core — Поток 2';
const STUDENT_ID = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1'; // запись студента Марины в потоке
const SUBJECT_TG = 1007; // «Марина» — субъект новой кампании
const SUBJECT_USER_ID = '77777777-7777-4777-8777-777777777777';
const MENTOR_TG = 1004; // «Алексей» — ментор потока и адресат
const MENTOR_USER_ID = '44444444-4444-4444-4444-444444444444';

const REVIEWS_LINK = '💬 Отзывы потока';
const NEW_REVIEW = 'У тебя новый отзыв';

const REWRITTEN = 'Отзыв о тебе переписан';

const REVIEW_TEXT = 'Ментор объяснял терпеливо и по задаче.';
const NEW_TEXT = 'Ментор объяснял терпеливо, по задаче и с примерами.';

/**
 * Марина завершила поток: ER открывает окно отзывов.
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
  await app.bus.delivered();
  const campaign = await app.reviewCampaignRepo.findBySubject(
    streamId,
    subjectId,
  );
  if (campaign === undefined) throw new Error('кампания не создана');
  return campaign;
}

/** Запись отзыва `authorTg` → `recipientId` через `dispatch`: первая — событие `created`, замена текста — `rewritten`. */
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

describe('новый отзыв (мир бота)', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('pr-review-chat');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Окно Марины открыто: кампания записана ER (задачи отзывов здесь не проверяем). */
  async function openWindow(): Promise<string> {
    await completeMarina(world.core.app);
    return (await campaignOf(world.core.app, SUBJECT_USER_ID)).uuid;
  }

  const notices = () =>
    world
      .person('dev')
      .lines()
      .filter((line) => line.text.includes(NEW_REVIEW));

  test('нажатие ссылки — отзывы потока: текст отзыва и подпись автора', async () => {
    const campaignId = await openWindow();
    await writeReview(world.core.app, {
      authorTg: SUBJECT_TG,
      campaignId,
      recipientId: MENTOR_USER_ID,
      text: REVIEW_TEXT,
    });
    const mentor = world.person('dev');
    await world.settled();
    expect(notices()).toHaveLength(1);

    await mentor.press(REVIEWS_LINK);

    expect(mentor.place().text).toContain('💬 Отзывы');
    expect(mentor.place().text).toContain(STREAM_TITLE);
    expect(mentor.place().text).toContain(REVIEW_TEXT);
    expect(mentor.place().text).toContain('Марина');
    expect(mentor.place().text).toContain('Алексей');
    expect(mentor.labels()).toContain('⬅️ К потоку');
  });

  test('Е-1. замена текста — «Отзыв о тебе переписан», ссылка — карточка с новым текстом', async () => {
    const campaignId = await openWindow();
    const write = (text: string) =>
      writeReview(world.core.app, {
        authorTg: SUBJECT_TG,
        campaignId,
        recipientId: MENTOR_USER_ID,
        text,
      });
    const rewrittenOf = () =>
      world
        .person('dev')
        .lines()
        .filter((line) => line.text.includes(REWRITTEN));
    await write(REVIEW_TEXT);
    await world.settled();

    await write(NEW_TEXT);
    await world.settled();

    const mentor = world.person('dev');
    expect(rewrittenOf()[0]?.text).toContain('Марина');
    await mentor.press(REVIEWS_LINK);
    expect(mentor.place().text).toContain(NEW_TEXT);
    expect(mentor.place().text).not.toContain(REVIEW_TEXT);
  });
});
