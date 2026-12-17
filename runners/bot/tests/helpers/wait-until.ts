/** Шаг опроса, мс. */
const POLL_MS = 20;

/**
 * Опрашивает `probe` раз в 20 мс до истины или таймаута. При таймауте не
 * бросает: проверку результата делает вызывающий тест. Шаг 5 мс обнажает
 * гонку `data-capsule.test`: прогоны планировщика пишут после уборки мира.
 */
export async function waitUntil(
  probe: () => boolean | Promise<boolean>,
  timeoutMs = 3000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await probe()) return;
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}
