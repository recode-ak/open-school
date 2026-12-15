import { describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  EnrollmentApprovedNotificationDef,
  OpenSchoolUiSetDef,
  SchoolReviewsScreenDef,
  SessionReminderNotificationDef,
  StreamInviteScreenDef,
} from '@o-scl/ui';
import { MemoryLogger } from 'dmg-core/testing';
import { type RenderContext, ScreenPreview } from 'dmg-ui';
import {
  DialogRenderer,
  type Message,
  MessagePreview,
  TextBuilder,
} from 'dmg-ui/chat-ui';
import { ExamplePreview } from 'dmg-ui/testing';
import {
  type SendMessageParams,
  TELEGRAM_CAPABILITIES,
  TelegramMessenger,
} from 'dmg-ui/tg-bot';
import { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import { OpenSchoolBotCodes } from '../../src/ui/open-school-bot-codes';
import { OpenSchoolBotViews } from '../../src/ui/open-school-bot-views';
import { TelegramSnapshotRenderer } from './telegram-snapshot-renderer';

// Рендерер снимков: сообщения — как их собирает беседа (`MessagePreview`),
// кнопки — рядами, как их рисует Telegram, вместе с «Назад» беседы; текст,
// кнопки-ссылки и кнопки уведомления — как у `DialogRenderer` пакета. Ширина
// ряда сверяется с настоящей клавиатурой `TelegramMessenger`.

const context: RenderContext = {
  locale: 'ru-RU',
  timeZone: TEST_SCHOOL.timeZone,
  delegate: false,
  readOnly: false,
};

const previewWith = (renderer: TelegramSnapshotRenderer | DialogRenderer) =>
  new ExamplePreview({
    set: OpenSchoolUiSetDef,
    codes: OpenSchoolBotCodes.ofSet(TEST_SCHOOL),
    renderer,
    context,
  });

const views = () => OpenSchoolBotViews.ofSet();
const rows = (back?: boolean) =>
  previewWith(
    new TelegramSnapshotRenderer(views(), back === undefined ? {} : { back }),
  );
const dialog = () =>
  previewWith(new DialogRenderer(views(), TELEGRAM_CAPABILITIES));

/** Кнопки сообщения так, как их получил бы Bot API: ряды подписей построчно. */
const telegramRows = async (message: Message): Promise<string> => {
  const api = new MemoryBotApi();
  await new TelegramMessenger({ api, logger: new MemoryLogger() }).show(
    '1',
    message,
  );
  const sent = api.journal.find((call) => call.method === 'sendMessage');
  const params = sent?.params as SendMessageParams | undefined;
  const keyboard = params?.reply_markup;
  if (keyboard === undefined || !('inline_keyboard' in keyboard)) return '';
  return keyboard.inline_keyboard
    .map((row) => row.map((button) => `[${button.text}]`).join(' '))
    .join('\n');
};

describe('TelegramSnapshotRenderer: экран', () => {
  test('«Назад» беседы — последним рядом после рядов представления', async () => {
    const own = await rows().screen(SchoolReviewsScreenDef, 'middle');
    const empty = await rows(false).screen(SchoolReviewsScreenDef, 'middle');

    expect(own).toBe(`${empty}\n[Назад]`);
  });

  test('`back: false` — путь пуст: варианты рядами, «Назад» нет', async () => {
    const empty = await rows(false).screen(SchoolReviewsScreenDef, 'middle');

    expect(empty).not.toContain('[Назад]');
    expect(empty.split('\n').at(-1)).toMatch(/^\[.+\] \[.+\]$/);
  });

  test('текст и кнопки-ссылки — как у `DialogRenderer`, отличаются только варианты', async () => {
    const own = await rows().screen(StreamInviteScreenDef, 'module');
    const base = await dialog().screen(StreamInviteScreenDef, 'module');
    const head = (shown: string) =>
      shown
        .split('\n\n')
        .filter((part) => !part.startsWith('['))
        .join('\n\n');

    expect(head(own)).toBe(head(base));
    expect(head(own)).toContain('(https://');
  });
});

describe('TelegramSnapshotRenderer: ряды', () => {
  test('ширина и порядок рядов — как у клавиатуры Telegram', async () => {
    const options = [
      ...Array.from({ length: 10 }, (_, i) => ({
        ref: `r${i}`,
        label: `${i + 1}`,
        row: 'numbers',
      })),
      { ref: 'a', label: 'Одна' },
      { ref: 'b', label: 'Ещё', row: 'pair' },
      { ref: 'c', label: 'Пара', row: 'pair' },
    ];
    const message: Message = {
      kind: 'text',
      text: TextBuilder.of('Текст'),
      options,
    };

    expect(TelegramSnapshotRenderer.buttons(message)).toBe(
      await telegramRows(message),
    );
  });
});

describe('TelegramSnapshotRenderer: уведомление', () => {
  test('кнопки — ряды клавиатуры Telegram: действия одним рядом, затем переход к экрану', async () => {
    const preview = await new ScreenPreview({
      set: OpenSchoolUiSetDef,
      codes: OpenSchoolBotCodes.ofSet(TEST_SCHOOL),
    }).notification(SessionReminderNotificationDef, 'at20');
    const message = new MessagePreview(
      views(),
      TELEGRAM_CAPABILITIES,
    ).notification(preview);
    const shown = await rows().notification(
      SessionReminderNotificationDef,
      'at20',
    );

    expect(preview.actions.length).toBeGreaterThan(1);
    expect(preview.links.length).toBeGreaterThan(0);
    expect(preview.outlinks).toEqual([]);
    expect(shown.endsWith(`\n\n${await telegramRows(message)}`)).toBe(true);
  });

  test('текст, кнопки-ссылки и кнопки — как у `DialogRenderer` на возможностях Telegram', async () => {
    const own = await rows().notification(
      EnrollmentApprovedNotificationDef,
      'approved',
    );

    expect(own).toBe(
      await dialog().notification(
        EnrollmentApprovedNotificationDef,
        'approved',
      ),
    );
    expect(own).toContain('(https://');
    expect(own).toContain('\n[');
  });
});
