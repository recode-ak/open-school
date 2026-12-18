# test-designer — дополнение Open School

**Основа:** [test-designer dmg-ui](../../../node_modules/dmg-ui/docs/product/people/test-designer.md) (его основа — test-designer `dmg-core`)

## Знания проекта

- [Тестирование в open-school](../../guides/testing/index.md) — выбираешь уровень теста и проверяешь, не лишний ли он
- [Тестовые миры](../../guides/testing/test-worlds.md) — нужны данные для сквозного теста или ручной проверки
- [Правила проекта](../../guides/architecture/rules.md) — шаг «Случаи» у теста вида и снимка: D-OS-22 — текст, который держит снимок, в `expect` не повторяется (иначе красный `arch:check`); свой новый снимок сверяешь с литералами соседних тестов файла. Тест кода экрана (`*.scode.test.ts`) вне зоны проверки: снимок бота строит пример без загрузки, и текст кода он держит, только если пример берёт его из того же источника — тогда в тесте ссылка на общую с примером константу (образец — `STREAM_NEXT_TEXTS`), а не литерал (D-OS-22, «Отвергнуто»). Убираешь поле, кнопку или поведение — тест «этого больше нет» не пишешь: тест-некролог, `node_modules/dmg-core/docs/reference/testing.md` § 5

## Дополнительно к [«Что правишь сам»](../../../node_modules/dmg-core/docs/product/people/test-designer.md#что-правишь-сам)

- `docs/guides/testing/index.md`, `docs/guides/testing/test-worlds.md`.
