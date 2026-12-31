import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AnyUiAppDef } from 'dmg-ui';
import { UiIds } from 'dmg-ui';
import { OPEN_SCHOOL_BOT_CONVERSATIONS } from '../../runners/bot/src/ui/open-school-bot.const';
import type { Operation, SentKind } from './rehearsal.types';

/** Приложение UI бота: одно место у этой версии и у `v0.43.1`. */
const BOT_UI = 'runners/bot/src/ui/open-school-bot.ui-app.ts';
/** Об отзывах и анкетах; «анкета закончена» ментору — тоже. */
const ASKED = /^(peer-review|questionnaire)\/|^courses\/wishConfirmed$/;

type Talk = { readonly person: string; readonly notified?: readonly string[] };

/**
 * Чем послано сообщение, не читая слов. Беседа помнит, о чём уже сказала:
 * хэш пары «уведомление, событие». События с их заданием — в журнале операций,
 * уведомления на каждое событие — в приложении UI той версии, что работала.
 */
export class MessageKinds {
  private constructor(
    private readonly dir: string,
    /** Событие → id уведомлений о нём. */
    private readonly notices: ReadonlyMap<string, readonly string[]>,
  ) {}

  /** `repo` — каталог версии школы, `dbDir` — копия, с которой она работала. */
  static async of(repo: string, dbDir: string): Promise<MessageKinds> {
    const loaded: { readonly OpenSchoolBotUiAppDef: AnyUiAppDef } =
      await import(join(repo, BOT_UI));
    const { set, notifications } = loaded.OpenSchoolBotUiAppDef;
    const ids = new UiIds(set);
    const notices = new Map<string, readonly string[]>();
    for (const def of notifications) {
      const { name } = def.event;
      const known = notices.get(name) ?? [];
      notices.set(name, [...known, ids.notification(def)]);
    }
    return new MessageKinds(
      join(dbDir, OPEN_SCHOOL_BOT_CONVERSATIONS),
      notices,
    );
  }

  /** Что людям послано по событиям `operations`: по виду, внутри — по людям. */
  async sent(operations: readonly Operation[]): Promise<readonly SentKind[]> {
    const kinds = this.kindsOf(operations);
    return this.talks()
      .flatMap(({ person, notified = [] }) =>
        notified.flatMap((key) => {
          const kind = kinds.get(key);
          return kind === undefined ? [] : [{ ...kind, person }];
        }),
      )
      .sort((a, b) =>
        `${a.kind} ${a.person}`.localeCompare(`${b.kind} ${b.person}`),
      );
  }

  /** Отметка беседы → вид. */
  private kindsOf(operations: readonly Operation[]) {
    const kinds = new Map<string, Omit<SentKind, 'person'>>();
    for (const { op, events = [] } of operations) {
      for (const { name, eventId } of events) {
        for (const id of this.notices.get(name) ?? []) {
          const notice = id.slice(id.indexOf('/') + 1);
          kinds.set(MessageKinds.keyOf(id, eventId), {
            ...{ kind: `${op} → ${notice}`, isAsked: ASKED.test(notice) },
          });
        }
      }
    }
    return kinds;
  }

  private talks(): readonly Talk[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => JSON.parse(readFileSync(join(this.dir, name), 'utf8')));
  }

  /** Как у беседы `dmg-ui` (`ConversationNotices`): наружу она ключа не отдаёт. */
  private static keyOf(notification: string, eventId: string): string {
    return new Bun.CryptoHasher('sha256')
      .update(JSON.stringify([notification, eventId]))
      .digest('hex');
  }
}
