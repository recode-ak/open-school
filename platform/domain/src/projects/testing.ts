/**
 * Вход `testing` модуля `projects` для тестов вне модуля (TST-07): дела школы в
 * polis и очереди задач в памяти.
 */

/** Тесты операций, меняющих и читающих дела школы (`backend/*`). */
export { AppTasksFake } from './app-tasks.fixture';
export type { AppTaskCall, FakeAppTask } from './app-tasks.fixture.types';
/** Тесты операций, берущих очередь `tasks` (`backend/*`). */
export { TaskTurnsFake } from './task-turns.fixture';
