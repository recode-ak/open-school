import { GROUP_INVITE_TEXTS, StudyHubScreenDef } from '@o-scl/ui';
import type { AnyNotificationDef } from 'dmg-ui';

/**
 * Строки «кнопка — что за ней» уведомлений о записи и возврате в поток:
 * группа — только при ссылке, учёба — всегда. Подписи — из Def: у учёбы —
 * своя подпись ссылки уведомления `def` на «Моя учёба» (`linkLabel`), та же,
 * что на кнопке.
 */
export class EnrolledButtonsText {
  private constructor() {}

  static lines(
    def: AnyNotificationDef,
    hasInvite: boolean,
    study: string,
  ): string {
    const group = `${GROUP_INVITE_TEXTS.button} — группа студентов школы: Telegram попросит отправить заявку, бот одобрит её сразу.`;
    const label = def.linkLabel(StudyHubScreenDef);
    // Нет ссылки на учёбу в Def — дефект кода, а не данные.
    if (label === undefined) {
      throw new Error(`${def.name}: нет ссылки на «${StudyHubScreenDef.name}»`);
    }
    const hub = `${label} — ${study}.`;
    return hasInvite ? `${group}\n${hub}` : hub;
  }
}
