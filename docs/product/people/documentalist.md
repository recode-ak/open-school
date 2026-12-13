# documentalist — дополнение Open School

**Основа:** [documentalist](../../../node_modules/dmg-core/docs/product/people/documentalist.md)

## Знания проекта

- Проверка ссылок проекта — переносишь или удаляешь лист: `bun run docs:links` (пути в тексте, кавычках и комментариях кода, раздел после пути; `scripts/doc-links.ts`; в `docs/roadmap/` будущий путь — `(будет)` после кавычек, путь другого репо — `node_modules/<пакет>/…`) и `bun run docs:check`
- [Где лежит документация](../../guides/architecture/docs-layout.md) — заводишь или переносишь лист: какое место школы у какой части дерева, что собирается, а не пишется
- Каталоги истории open-school — правишь ссылки: `work/archive/`, `docs/research/`, `CHANGELOG.md` не трогаешь; исключение — адрес удалённого листа, который роняет проверку ссылок: он правится как адрес («в git — `<коммит>`»), текст вокруг — нет

## Дополнительно к [«Перенос и удаление»](../../../node_modules/dmg-core/docs/product/people/documentalist.md#перенос-и-удаление)

- История есть и внутри живых файлов: строки «Откуда» записей очереди `docs/roadmap/`, тела записей `docs/decisions.md` — не переписываются под новое устройство. Переносишь лист — путь в них правится как адрес (кавычки `docs/roadmap/` проверяет `docs:links`), формулировка — нет.
- Снимаешь устройство, о котором есть решение, — решение получает пометку «заменено <ID>» или «уточнено» по шапке `docs/decisions.md`; текст решения не правится.

## Дополнительно к [«Что правишь сам»](../../../node_modules/dmg-core/docs/product/people/documentalist.md#что-правишь-сам)

- `llms.txt`, `docs/index.md`, оглавления контура `docs/product/index.md` и `docs/product/people/index.md`, навыки разделов `docs/guides/architecture/index.md` и `docs/guides/ops/index.md`.
