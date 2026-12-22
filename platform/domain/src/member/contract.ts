/**
 * Контракт модуля member — вход для остального кода: паспорт модуля и субъект
 * приложения.
 */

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
