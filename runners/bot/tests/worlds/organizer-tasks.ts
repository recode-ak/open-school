import { CORE_EDUCATION_WORLD } from './core-education';
import type { WorldDefinition } from './types';

/**
 * Мир `organizer-tasks` — `core-education` плюс два человека для ручной
 * проверки сверки задач организаторов (запуск — `WORLD=organizer-tasks`):
 *   - Алия — заявка на вход в группу студентов ждёт решения, подана T-3д;
 *   - Аскар — вошёл в группу без основания T-9д (вход в настоящую группу
 *     Telegram dev-бот изобразить не может, поэтому запись лежит в мире).
 * Организатор школы один — Ольга (`school-organizer`) из `core-education`:
 * после старта бота у неё две открытые задачи, давняя — Аскар.
 */
export const ORGANIZER_TASKS_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'organizer-tasks',
  description:
    'core-education плюс заявка в группу студентов и участник без основания: задачи организатора после сверки',
  persons: [
    ...(CORE_EDUCATION_WORLD.persons ?? []),
    {
      key: 'aliya',
      name: 'Алия Студентова',
      telegramId: 100000031,
      registeredAt: 'T-20d',
      nick: 'aliya_s',
    },
    {
      key: 'askar',
      name: 'Аскар Жумабаев',
      telegramId: 100000032,
      registeredAt: 'T-30d',
      nick: 'askar_zh',
    },
  ],
  groupParticipants: [
    {
      key: 'gp-aliya',
      personKey: 'aliya',
      request: { status: 'pending', requestedAt: 'T-3d' },
    },
    {
      key: 'gp-askar',
      personKey: 'askar',
      outsider: { since: 'T-9d' },
    },
  ],
};
