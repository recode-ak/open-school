import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  EditStreamUcDef,
  GetStudentInStreamUcDef,
  InactivitySweepJobDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { openTaskKinds } from '../helpers/open-task-kinds';
import { CORE_EDUCATION_ANCHOR } from '../worlds';

// Просьба вернуться на `dmg-ui` (leave-return Ф2): путь сквозь сборку —
// обход записывает «перестал учиться» → кнопка сообщения → подтверждение →
// `requestReturn` → ментору «📋 Новая задача» → карточка задачи → «Принять»
// (`reinstateStudent`) или «Отклонить» с причиной (`declineReturnRequest`) →
// сообщение студенту; после отказа — просьба снова с карточки потока.
// Граница: тексты — снимки примеров и карточек задач; здесь — строки, по
// которым видно, что путь дошёл, и состояние записи и задач домена. Мир —
// как у `streams-lapse.e2e.test.ts`: Андрей в идущем потоке 2, срок 10 дн.,
// запись — день 14 без занятий.

const ANDREY_TG = 1003; // «Андрей» — студент потока 2
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»

const DAY = 24 * 60 * 60 * 1000;

/** День `n` без занятий Андрея: шаг выдан за 15 дней до якоря. */
const dayOf = (n: number): number =>
  CORE_EDUCATION_ANCHOR.getTime() - 15 * DAY + n * DAY;

const LAPSED = 'Ты перестал учиться в потоке «JS Core — Поток 2».';
const ASK = '📨 Попроситься обратно';
const CONFIRM = '📨 Попроситься обратно?';
const SENT = '📨 Просьба отправлена ментору';
const NEW_CASE =
  '📋 Новая задача: Андрей просится обратно в поток «JS Core — Поток 2».';
const TO_TASK = '▶️ К задаче';
const CASE_HEAD = '↩️ Андрей просится обратно в поток «JS Core — Поток 2»';
const APPROVE = '✅ Принять';
const DECLINE = '❌ Отклонить';
const YES = 'Да';
const APPROVED = '✅ Просьба принята: Андрей снова в потоке.';
const DECLINED_NOTE = '❌ Просьба отклонена: Андрей получит причину.';
const BACK_IN = 'ментор принял твою просьбу';
const REASON = 'Поток ушёл далеко вперёд — приходи в весенний.';
const NOT_ACCEPTED =
  '🚫 Ментор не принял просьбу вернуться в поток «JS Core — Поток 2».';
const TO_STREAM = '📋 К потоку';
const PAST_DECLINE = `🚫 Ментор не принял прошлую просьбу: ${REASON}`;
const PAST_DECLINE_MENTOR = '🚫 Прошлую просьбу ты отклонил';
const PENDING = '⏳ Ты попросился обратно';

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

const linesWith = (person: SchoolPerson, words: string): BotChatLine[] =>
  person.lines().filter((line) => line.text.includes(words));

/** Часы мира вперёд на `ms`; задания запускает тест. */
const advance = (world: SchoolWorld, ms: number): void =>
  world.core.setNow(world.core.now() + ms);

const sweep = async (world: SchoolWorld) =>
  expectOk(await world.core.app.runJob(StreamModuleDef, InactivitySweepJobDef));

const userOf = (world: SchoolWorld, tg: number) =>
  world.core.app.userByTelegramId(tg);

/** Запись Андрея в потоке глазами самого Андрея. */
const recordOf = async (world: SchoolWorld) =>
  expectOk(
    await world.core.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentInStreamUcDef.command({ streamId: STREAM }),
      await userOf(world, ANDREY_TG),
      testTrace(),
    ),
  );

/** Мир осел, сообщений с `words` не меньше `count`; возвращает последнее. */
const arrived = async (
  world: SchoolWorld,
  person: SchoolPerson,
  words: string,
  count = 1,
): Promise<BotChatLine> => {
  await world.settled();
  const lines = linesWith(person, words);
  expect(lines.length).toBeGreaterThanOrEqual(count);
  const line = lines.at(-1);
  if (line === undefined) throw new Error(`нет «${words}»`);
  return line;
};

const tapOn = (person: SchoolPerson, line: BotChatLine, label: string) =>
  person.pressIn(line.text, label);

describe('просьба вернуться: «перестал учиться» → просьба → решение ментора (OpenSchoolWorld)', () => {
  let world: SchoolWorld;

  const andrey = () => world.person('andrey');
  const mentor = () => world.person('dev');

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-return-e2e', {
      at: dayOf(10),
    });
    expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        EditStreamUcDef.command({ streamId: STREAM, idleTerm: '10d' }),
        await userOf(world, MENTOR_TG),
        testTrace(),
      ),
    );
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Дни 10, 12, 14 — обходы до записи «перестал учиться»; сообщение Андрею. */
  const lapsed = async (): Promise<BotChatLine> => {
    await sweep(world);
    advance(world, 2 * DAY);
    await sweep(world);
    advance(world, 2 * DAY);
    await sweep(world);
    return arrived(world, andrey(), LAPSED);
  };

  /** Из сообщения «перестал учиться» — подтверждение и просьба; ментору — «Новая задача». */
  const askFrom = async (line: BotChatLine, label = ASK, count = 1) => {
    await tapOn(andrey(), line, label);
    expect(andrey().last().text).toContain(CONFIRM);
    await andrey().press(ASK);
    expect(andrey().last().text).toContain(SENT);
    return arrived(world, mentor(), NEW_CASE, count);
  };

  test('В-1. «📨 Попроситься обратно» в «перестал учиться» → подтверждение → «Просьба отправлена»; ментору «Новая задача» → «✅ Принять» → «Да»: итог задачи, Андрею «ментор принял твою просьбу», запись учится, задачи просьбы нет', async () => {
    const message = await lapsed();
    expect(labelsOf(message)).toContain(ASK);

    const newCase = await askFrom(message);
    expect((await recordOf(world)).returnRequest?.pendingAt).toBeDefined();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).toContain(
      STREAM_TASK_KINDS.returnRequest,
    );

    await tapOn(mentor(), newCase, TO_TASK);
    expect(mentor().last().text).toContain(CASE_HEAD);
    await mentor().press(APPROVE);
    await mentor().press(YES);
    expect(mentor().last().text).toContain(APPROVED);

    const back = await arrived(world, andrey(), BACK_IN);
    expect(back.text).toContain('↩️ Ты снова в потоке «JS Core — Поток 2»');
    expect(await recordOf(world)).toMatchObject({
      student: { status: 'active' },
    });
    await world.settled();
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).not.toContain(
      STREAM_TASK_KINDS.returnRequest,
    );
  });

  test('В-2. «❌ Отклонить» с причиной: Андрею причина и «📋 К потоку»; карточка — прошлый отказ и кнопка; просьба снова — ментору второе «Новая задача» с прошлым отказом; карточка — «ждёт решения»', async () => {
    const message = await lapsed();
    const newCase = await askFrom(message);

    await tapOn(mentor(), newCase, TO_TASK);
    await mentor().press(DECLINE);
    await mentor().say(REASON);
    // Отказ снова открывает задачу «поток можно завершить» — его «Новая задача»
    // приходит следом, итог — на экране задач, не последним сообщением.
    await arrived(world, mentor(), DECLINED_NOTE);

    const declined = await arrived(world, andrey(), NOT_ACCEPTED);
    expect(declined.text).toContain(`Причина: ${REASON}`);
    expect(await recordOf(world)).toMatchObject({
      student: { status: 'abandoned' },
      returnRequest: { lastDecline: { reason: REASON } },
    });
    expect(await openTaskKinds(world.core.app, MENTOR_TG)).not.toContain(
      STREAM_TASK_KINDS.returnRequest,
    );

    // Часы мира стоят: просьба в тот же момент, что отказ, всё равно ждёт
    // (агрегат ставит её сразу после отказа).
    await tapOn(andrey(), declined, TO_STREAM);
    expect(andrey().last().text).toContain(PAST_DECLINE);
    expect(labelsOf(andrey().last())).toContain(ASK);
    await andrey().press(ASK);
    expect(andrey().last().text).toContain(CONFIRM);
    await andrey().press(ASK);
    expect(andrey().last().text).toContain(SENT);

    const again = await arrived(world, mentor(), NEW_CASE, 2);
    await tapOn(mentor(), again, TO_TASK);
    expect(mentor().last().text).toContain(PAST_DECLINE_MENTOR);

    // Старая кнопка «перестал учиться» при ждущей просьбе — строка «ждёт»,
    // кнопки просьбы нет (V2 ревью Ф2).
    await tapOn(andrey(), message, ASK);
    expect(andrey().last().text).toContain(PENDING);
    expect(labelsOf(andrey().last())).toEqual([TO_STREAM]);

    await andrey().press(TO_STREAM);
    expect(andrey().last().text).toContain(PENDING);
    expect(andrey().last().text).not.toContain(PAST_DECLINE);
    expect(labelsOf(andrey().last())).not.toContain(ASK);
  });
});
