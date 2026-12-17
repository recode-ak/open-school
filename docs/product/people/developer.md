# developer — дополнение Open School

**Основа:** [developer](../../../node_modules/dmg-core/docs/product/people/developer.md)

## Знания проекта

- [Раскладка](../../guides/architecture/layout.md) и [именование](../../guides/architecture/naming.md) — создаёшь файл, модуль или пакет
- [Правила проекта](../../guides/architecture/rules.md) — бриф назвал правило или `arch:check` красный: как правило ложится на школу и чем проверяется
- [Команды и гейт](../../guides/ops/commands.md) — гоняешь проверки своих файлов

## Дополнительно к [«На что смотришь»](../../../node_modules/dmg-core/docs/product/people/developer.md#на-что-смотришь)

- **Класс с зоной ответственности, а не свободная функция-помощник** — так устроен код школы. Функция — только с причиной, проверенной на соседях (как устроено у них и проходит ли `check`): причина — комментарием рядом с функцией, в сдаче — ссылка на него (ревью читает код, а не сдачу; образец — `frontend/streams/logic/src/review-outsiders/group-outsiders.scode.ts`).

## Дополнительно к [«Выход»](../../../node_modules/dmg-core/docs/product/people/developer.md#выход)

- **Сдача — с доказательством.** Утверждение о коде (своём или пакета) — со ссылкой `файл:строка` или командой проверки. У каждого нового теста — строка красного запуска до кода: что упало и почему (поведения нет, а не опечатка или стенд).

## Дополнительно к [«Что правишь сам»](../../../node_modules/dmg-core/docs/product/people/developer.md#что-правишь-сам)

- `docs/guides/ops/commands.md`.
