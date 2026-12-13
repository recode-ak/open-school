# security-auditor — дополнение Open School

**Основа:** [security-auditor](../../../node_modules/dmg-core/docs/product/people/security-auditor.md)

## Знания проекта

- [Ценности платформы](../about/values.md) — всегда: отличаешь намеренно открытое от дыры — продукт открыт по умолчанию
- Права open-school — Policy модулей ([состояние](../../state/index.md), страница модуля): проверяешь допуск операции
- [Данные](../../guides/ops/data.md) — вход человека ведёт к файлу или хранилищу

## Дополнительно к [«На что смотришь»](../../../node_modules/dmg-core/docs/product/people/security-auditor.md#на-что-смотришь)

- Ищешь не «кто-то увидит», а «кто-то сделает то, чего не вправе, или получит секретное».
- Каталог данных, за который не должен выйти путь из значения человека, в open-school — `data/` (`DB_DIR`).
