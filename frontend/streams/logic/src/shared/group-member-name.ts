/**
 * Имя человека группы студентов в подписях и заметках потоков: из профиля;
 * профиля нет или чтение отказало — «без имени». Одно на экран «Участники
 * без основания» и задачи «Моих задач» потоков.
 */
export class GroupMemberName {
  /** Подпись человека без профиля. */
  static readonly NONE = 'без имени';

  private constructor() {}

  /** Имя из профиля; нет — «без имени». */
  static of(name: string | undefined): string {
    return name ?? GroupMemberName.NONE;
  }
}
