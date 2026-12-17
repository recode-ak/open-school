# dossier — модуль агрегации «досье»

**Назначение:** что такое бэкенд-пакет модуля `dossier` и в каком он состоянии сейчас; берёшь, когда нужно понять, что в нём уже есть и куда он растёт.

Модуль агрегации фактов по модулю учёбы и по студенту в целом (бывш. `metrics`
— карта модулей: [docs/roadmap/stages.md](../../docs/roadmap/stages.md)). Потребляет
факты из peer-review, sessions, stream и сводит их в досье; предъявление —
модуль `passport` ([digital-passport.md](../../docs/roadmap/metrics/digital-passport.md)).
Замысел:
[docs/roadmap/metrics/metrics-system.md](../../docs/roadmap/metrics/metrics-system.md).

## Состояние

Пустой модуль на Def: `DossierModuleDef` (`platform/domain/src/dossier/dossier.module.ts`)
без `external`, `dependsOn: []`; агрегатов, UC, ER, Job и событий нет.
Пакет — только сборка модуля (`createDossierModule`, пустые карты); корень
приложения подключает его в `OpenSchoolApp`.

В домене (`platform/domain/src/dossier`) лежат перенесённые из `peer-review` схемы
оценки навыков:

- `categories.ts` — категории и подкатегории навыков, веса, маппинг;
- `scores.ts` — балл по подкатегории (`SkillScore`).

Агрегаты, репозитории и UC появятся с треком досье.

Термин «досье» закреплён за этим модулем — кампании peer-review досье не
называются ([концепция peer-review](../../platform/domain/docs/peer-review.md) § 7).
