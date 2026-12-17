# test-designer — дополнение Open School

**Основа:** [test-designer dmg-ui](../../../node_modules/dmg-ui/docs/product/people/test-designer.md) (его основа — test-designer `dmg-core`)

## Знания проекта

- [Тестирование в open-school](../../guides/testing/index.md) — выбираешь уровень теста и проверяешь, не лишний ли он
- [Тестовые миры](../../guides/testing/test-worlds.md) — нужны данные для сквозного теста или ручной проверки
- [Правила проекта](../../guides/architecture/rules.md) — шаг «Случаи» у теста вида и снимка: D-OS-22 — текст, который держит снимок, в `expect` не повторяется (иначе красный `arch:check`); свой новый снимок сверяешь с литералами соседних тестов файла. Убираешь поле, кнопку или поведение — тест «этого больше нет» не пишешь: тест-некролог, `node_modules/dmg-core/docs/reference/testing.md` § 5

## Дополнительно к [«Чего не решаешь»](../../../node_modules/dmg-core/docs/product/people/test-designer.md#чего-не-решаешь)

- **Тест идёт путём человека,** иначе он зеленеет и при поломке: жмёт кнопку живого сообщения, а не прошлого; варианты берёт у экрана, а не подаёт руками; субъект — с настоящей ролью; ожидание текста — из spec, а не из вывода кода.

## Дополнительно к [«Что правишь сам»](../../../node_modules/dmg-core/docs/product/people/test-designer.md#что-правишь-сам)

- `docs/guides/testing/index.md`, `docs/guides/testing/test-worlds.md`.
