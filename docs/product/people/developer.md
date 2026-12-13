# developer — дополнение Open School

**Основа:** [developer](../../../node_modules/dmg-core/docs/product/people/developer.md)

## Знания проекта

- [Раскладка](../../guides/architecture/layout.md) и [именование](../../guides/architecture/naming.md) — создаёшь файл, модуль или пакет
- [Команды и гейт](../../guides/ops/commands.md) — гоняешь проверки своих файлов

## Дополнительно к [«На что смотришь»](../../../node_modules/dmg-core/docs/product/people/developer.md#на-что-смотришь)

- **Класс с зоной ответственности, а не свободная функция-помощник** — так устроен код школы. Функция — только с причиной, проверенной на соседях (как устроено у них и проходит ли `check`): причина — комментарием рядом с функцией, в сдаче — ссылка на него (ревью читает код, а не сдачу; ui-workarounds Ф2, `frontend/streams/logic/src/review-outsiders/group-outsiders.scode.ts`).

## Дополнительно к [«Сдача»](../../../node_modules/dmg-core/docs/product/processes/shared/implementation.md#сдача)

- **Слитые тесты — та же таблица, что удалённые:** несколько случаев свёрнуты в один или в `test.each` — строка «что защищал → где покрыто». «Переписаны» без таблицы ревью не отличит от потери случая (ui-workarounds Ф4: случаи `|` и `&` разбора `check` выпали и вернулись по ревью).

## Дополнительно к [«Что правишь сам»](../../../node_modules/dmg-core/docs/product/people/developer.md#что-правишь-сам)

- `docs/guides/ops/commands.md`, `docs/guides/ops/release.md`.
