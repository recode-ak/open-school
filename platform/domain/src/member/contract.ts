/**
 * Контракт модуля member — вход для остального кода: паспорт модуля, субъект
 * приложения, Def операций с их видом и отказами, правило о личке.
 */

/**
 * Кто: рассылка старого бота. Зачем: закрыта ли личка — то же правило, что у
 * агрегата и субъекта вызова.
 */
export { DirectChannel } from './member/direct-channel';
/** Кто: резолвер сборки. Зачем: выход `getMember` — источник субъекта вызова. */
export type { MemberView } from './member/member.ar';
/** Кто: резолвер сборки. Зачем: «записи участника нет» — не сбой. */
export { MemberErrors } from './member/member.errors';
/** Кто: агент от имени человека. Зачем: свой uuid и роли спросившего. */
export { GetMeUcDef } from './member/uc/get-me.uc';
/** Кто: резолвер сборки. Зачем: роли платформы и личка для субъекта вызова. */
export { GetMemberUcDef } from './member/uc/get-member.uc';
/** Кто: модератор вызовом по имени. Зачем: назначить автора контента или модератора. */
export { GrantRoleUcDef } from './member/uc/grant-role.uc';
/** Кто: экраны, где человеку собираются писать. Зачем: пометка «личка закрыта». */
export { ListClosedChannelsUcDef } from './member/uc/list-closed-channels.uc';
/** Кто: модератор вызовом по имени. Зачем: снять роль платформы. */
export { RevokeRoleUcDef } from './member/uc/revoke-role.uc';
/** Кто: бот от имени человека. Зачем: написал в личку или заблокировал бота. */
export { SetDirectChannelUcDef } from './member/uc/set-direct-channel.uc';
/** Кто: сборка приложения и `dependsOn` других модулей. Зачем: паспорт модуля. */
export { MemberModuleDef } from './member.module';
/**
 * Субъект `Caller` (D-OS-24). Кто: резолвер сборки порождает; политики модулей,
 * экраны и бот спрашивают.
 */
export {
  OpenSchoolSubject,
  type OpenSchoolSubjectSource,
  type SchoolRole,
} from './open-school-subject';
