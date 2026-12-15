import type { InstanceView, NotificationPreview } from 'dmg-ui';
import {
  type AppChatViews,
  type Message,
  type MessageOption,
  MessagePreview,
  MessageRows,
  PlainText,
} from 'dmg-ui/chat-ui';
import type { ExampleRenderer } from 'dmg-ui/testing';
import { TELEGRAM_CAPABILITIES } from 'dmg-ui/tg-bot';

/**
 * Кнопок в ряду у Telegram — `TELEGRAM_LIMITS.row`
 * (`node_modules/dmg-ui/packages/tg-bot/src/messenger/telegram.const.ts`);
 * из `dmg-ui/tg-bot` не экспортируется, сверка — тест рендерера. Ряды режет
 * порт мессенджера, а не `MessagePreview`: печать рядов — здесь.
 */
const TELEGRAM_ROW = 8;

/** Кнопки сообщения для печати: подписи вариантов с ключом ряда и кнопки-ссылки. */
type Buttons = {
  readonly options: readonly {
    readonly label: string;
    readonly row?: string;
  }[];
  readonly links?: readonly { readonly label: string; readonly url: string }[];
};

/** Сборка рендерера: экран открыт с непустым путём беседы (по умолчанию) или с пустым. */
type TelegramSnapshotSpec = { readonly back?: boolean };

/**
 * Рендер примеров для снимков (порт `ExampleRenderer` `dmg-ui`; альбом из
 * снимков — `docs/guides/testing/live-run.md`, «Альбом экранов — из снимков»):
 * сообщения экрана и уведомления собирает `MessagePreview` на возможностях
 * Telegram, как их собирает беседа (D-UI-183, D-UI-184): у экрана — «Назад»
 * беседы при непустом пути, у уведомления — ряд действий, переходы к экрану
 * и кнопки-ссылки. Печать — как у `DialogRenderer` пакета: текст,
 * кнопки-ссылки строками `подпись (адрес)`, варианты — рядами Telegram, ряд —
 * строкой `[a] [b]`. Небезопасный адрес кнопки-ссылки, который Telegram
 * отбросит (`TelegramKeyboard.safe`), печатается как есть.
 * @see telegram-snapshot-renderer.test.ts
 */
export class TelegramSnapshotRenderer implements ExampleRenderer {
  private readonly preview: MessagePreview;
  private readonly back: boolean;

  constructor(views: AppChatViews, spec: TelegramSnapshotSpec = {}) {
    this.preview = new MessagePreview(views, TELEGRAM_CAPABILITIES);
    this.back = spec.back ?? true;
  }

  /** Кнопки построчно: ссылки по одной, затем ряды вариантов, как в клавиатуре Telegram. */
  static buttons(message: Buttons): string {
    const links = (message.links ?? []).map(
      (link) => `${link.label} (${link.url})`,
    );
    const options = message.options.map(
      (option, i): MessageOption => ({
        ref: String(i),
        label: option.label,
        ...(option.row === undefined ? {} : { row: option.row }),
      }),
    );
    const rows = MessageRows.of(options, TELEGRAM_ROW).map((row) =>
      row.map((option) => `[${option.label}]`).join(' '),
    );
    return [links.join('\n'), rows.join('\n')]
      .filter((part) => part !== '')
      .join('\n\n');
  }

  screen(view: InstanceView): string {
    return this.preview
      .screen(view, { back: this.back })
      .map((message) => TelegramSnapshotRenderer.plain(message))
      .join('\n\n');
  }

  notification(preview: NotificationPreview): string {
    return TelegramSnapshotRenderer.plain(this.preview.notification(preview));
  }

  /** Текст и кнопки сообщения; пустые части опускаются. */
  private static plain(message: Message): string {
    return [
      PlainText.of(message.text),
      TelegramSnapshotRenderer.buttons(message),
    ]
      .filter((part) => part !== '')
      .join('\n\n');
  }
}
