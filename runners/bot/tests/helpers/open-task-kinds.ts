import { ListMyTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { TestApp } from './test-app';
import { waitUntil } from './wait-until';

/**
 * Виды открытых дел человека `tg` по алфавиту: чтение модуля задач мимо
 * беседы, по странице на дело. Проверка «какие дела ждут» без текстов
 * карточек — их держат вклады и снимки.
 */
export async function openTaskKinds(
  app: TestApp,
  tg: number,
): Promise<string[]> {
  const user = await app.userByTelegramId(tg);
  const pageOf = async (page: number) =>
    expectOk(
      await app.apiApp.dispatch(
        TaskModuleDef,
        ListMyTasksUcDef.command({ page }),
        user,
        testTrace(),
      ),
    );
  const { total } = await pageOf(0);
  const kinds: string[] = [];
  for (let page = 0; page < total; page++) {
    const { task } = await pageOf(page);
    if (task !== undefined) kinds.push(task.kind);
  }
  return kinds.sort();
}

/**
 * Ждёт, пока виды открытых дел `tg` станут `kinds` (реакции идут вперегонки с
 * беседой), и возвращает фактические — проверку делает тест.
 */
export async function settledTaskKinds(
  app: TestApp,
  tg: number,
  kinds: readonly string[],
): Promise<string[]> {
  const expected = [...kinds].sort().join();
  await waitUntil(
    async () => (await openTaskKinds(app, tg)).join() === expected,
  );
  return openTaskKinds(app, tg);
}
