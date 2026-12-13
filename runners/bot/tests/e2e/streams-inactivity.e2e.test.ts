import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  InactivitySweepJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { BotWorld } from '../helpers/bot-world';
import type { TestClock } from '../helpers/test-clock';
import { waitUntil } from '../helpers/wait-until';
import { CORE_EDUCATION_ANCHOR } from '../worlds';

// Уведомления о бездействии на `dmg-ui`. Пути (Д), которых нет ниже:
// - 5-й день по часам мира: Job → студенту «Учёба стоит» → ссылка → карточка
//   потока с «Покинуть учёбу»;
// - 7-й день: Job → ментору «Кандидат на снятие» → ссылка → экран кандидата →
//   «Снять с учёбы» → «Да» → студенту ровно одно «Ты снят с учёбы» со ссылкой
//   на карточку, ментору «покинул» нет.
// Граница: тексты — снимки, ветки — код экрана. Дни и повторы предупреждений,
// сброс отсчёта шагом — агрегат студента и Job; получатели по причине ухода —
// `AbandonmentRecipientsDqs`; самовыход и снятие ментором — тот же код
// уведомлений; получатель без собеседника — пакет `dmg-ui` и
// `streams-group.e2e.test.ts`.
// Время — управляемые часы мира: Андрей зачислен за 15 дней до якоря и не
// завершил ни одного шага, так что `startAt` = якорь − 10 дней — его 5-й день
// без активности. «Ровно одно» — после тишины `QUIET_MS`.

const ANDREY_TG = 1003; // «Андрей» — студент потока 2 (запись `f0f0…`)
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const STREAM_TITLE = 'JS Core — Поток 2';

const DAY = 24 * 60 * 60 * 1000;
/** Ожидание «ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

const CARD_LINK = 'Карточка потока';
const CANDIDATE_LINK = '🛑 Кандидат на снятие';
const DROP_BUTTON = '🚪 Покинуть учёбу';
const REMOVE_BUTTON = '⚠️ Снять с учёбы';

const CANDIDATE = 'Кандидат на снятие с учёбы';
const REMOVED = 'Ты снят с учёбы';
const REMOVED_BY_MENTOR = 'Ментор снял тебя с учёбы';
const LEFT = 'покинул учёбу';

/** Андрей бездействует 5 дней: зачислен за 15 дней до якоря, шагов нет. */
const FIFTH_DAY = CORE_EDUCATION_ANCHOR.getTime() - 10 * DAY;

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

const withText = (lines: readonly BotChatLine[], text: string) =>
  lines.filter((line) => line.text.includes(text));

function clockOf(world: BotWorld): TestClock {
  const { clock } = world.app;
  if (clock === undefined) throw new Error('у мира нет часов');
  return clock;
}

const sweep = async (world: BotWorld) =>
  expectOk(await world.app.runJob(StreamModuleDef, InactivitySweepJobDef));

describe('уведомления о бездействии и об уходе (BotWorld)', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('streams-inactivity-e2e', {
      clock: { startAt: FIFTH_DAY },
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('ссылка «Учёба стоит» открывает карточку потока', async () => {
    const student = world.person(ANDREY_TG);
    await sweep(world);
    await waitUntil(() => student.lines().length > 0);

    await student.press(CARD_LINK);

    expect(student.last().text).toContain(STREAM_TITLE);
    expect(labelsOf(student.last())).toContain(DROP_BUTTON);
  });

  test('после снятия: студент получает ровно одно «Ты снят с учёбы» со ссылкой на карточку; ментору «покинул» нет', async () => {
    const student = world.person(ANDREY_TG);
    const mentor = world.person(MENTOR_TG);
    clockOf(world).advance(2 * DAY);
    await sweep(world);
    await waitUntil(() => withText(mentor.lines(), CANDIDATE).length > 0);
    await mentor.press(CANDIDATE_LINK);
    await mentor.press(REMOVE_BUTTON);

    await mentor.press('Да');
    await waitUntil(() => withText(student.lines(), REMOVED).length > 0);
    await Bun.sleep(QUIET_MS);

    const removed = withText(student.lines(), REMOVED);
    expect(removed).toHaveLength(1);
    expect(removed[0]?.text).toContain(STREAM_TITLE);
    expect(removed[0]?.text).not.toContain(REMOVED_BY_MENTOR);
    expect(labelsOf(removed[0] as BotChatLine)).toEqual([CARD_LINK]);
    expect(withText(mentor.lines(), LEFT)).toEqual([]);
  });
});
