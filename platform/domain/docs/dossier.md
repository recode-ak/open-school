# Досье

**Назначение:** почему и как задуман доменный модуль `dossier`: какой вопрос он занимает в пайплайне метрик, что в нём есть сейчас (словарь навыков) и где его граница с анкетами, отзывами и паспортом.

**Текущее состояние:** [docs/state/open-school/dossier/](../../../docs/state/open-school/dossier/index.md) — модуль без узлов; паспорт — [`dossier.module.ts`](../src/dossier/dossier.module.ts), вход для других модулей — [`contract.ts`](../src/dossier/contract.ts) (только паспорт); сборка — `backend/dossier/src`, состояние модуля словами — `backend/dossier/README.md`. Перечней здесь нет. Замысел метрик — [metrics-system.md](../../../docs/roadmap/metrics/metrics-system.md), словарь, шкала и формулы — [metrics-conception.md](../../../docs/roadmap/metrics/metrics-conception.md).

---

## 1. Зачем модуль

Модуль займёт вопрос **что известно о студенте** — агрегацию метрик и отзывов по модулю учёбы и по студенту в целом ([stages.md](../../../docs/roadmap/stages.md), «Карта доменных модулей»). Пайплайн метрик режется по ответственности: `sessions` — что произошло, `peer-review` — что люди сказали друг о друге, `questionnaire` — движок анкет, `dossier` — агрегация, `passport` — предъявление; клиент спрашивает, модуль-владелец разруливает — D-65 ([metrics-system.md](../../../docs/roadmap/metrics/metrics-system.md), «Решения-контуры», п. 5).

**Слова.** «Досье» — слово агрегации: кампании отзывов досье не называются ([peer-review.md](./peer-review.md) § 7). «Метрики» — название данных (баллы Лайкерта), а не модуля ([metrics-system.md](../../../docs/roadmap/metrics/metrics-system.md), шапка; README — модуль «бывш. `metrics`»).

## 2. Что есть сейчас

**Заготовка без поведения.** У Def нет агрегатов, UC, реакций и заданий, `dependsOn` пуст ([`dossier.module.ts`](../src/dossier/dossier.module.ts)); модуль входит в граф приложения (`platform/domain/src/open-school.app.ts`) и в сборку, но данных у него нет — `runners/assembly/src/data-layout.ts:10`. Раскладка называет его пустым модулем без поведения (`docs/guides/architecture/layout.md` § 2).

**Словарь навыков** — единственное содержание ([`state.ts`](../src/dossier/state.ts)):

- **категория и подкатегория** — три категории (профессиональные, командные, личностные), у каждой свой список подкатегорий ([`categories.ts`](../src/dossier/categories.ts)); смысл подкатегорий — [metrics-conception.md](../../../docs/roadmap/metrics/metrics-conception.md) § 1;
- **маппинг вопроса на навык** — категория, подкатегория и вес; вес — одно из трёх значений, место их определения одно (`categories.ts:44`; смысл весов — metrics-conception § 5);
- **балл по подкатегории** — результат оценки, от 1 до 5 ([`scores.ts`](../src/dossier/scores.ts); шкала — metrics-conception § 2).

Пару «категория — подкатегория» держит сама схема (вариант по категории): подкатегорию одной категории в другую не положить ни в маппинге, ни в балле (`categories.ts:54`, `scores.ts:11`).

Схемы перенесены сюда из `peer-review` (README) и потребителей вне модуля не имеют (`git grep -E "SkillMapping|SkillScore"` — только `platform/domain/src/dossier` и документы). Судьба схем и их тестов — T-DEBT-13: появится потребитель — остаются, нет — удаляются вместе с тестами.

## 3. Границы с соседями

- **Анкеты.** `questionnaire` словаря не знает: вопрос Лайкерта несёт узкую структуру — категория и подкатегория строками, вес числом, балл в 1–5 (`platform/domain/src/questionnaire/questionnaire/likert/likert-question.ts:19`; metrics-system, п. 1). Кто проверит вход анкеты по словарю досье — не решено: комментарий там же называет местом полной проверки `peer-review` (C-DEBT-112).
- **Отзывы.** Кампания отзывов — сбор фактов, формул агрегации в ней нет: «все цифры по модулю» собирает `dossier` композицией фасадов `peer-review`, `sessions`, `stream` ([peer-review-system.md](../../../docs/roadmap/metrics/peer-review-system.md) § 2, п. 1; отвергнута «агрегирующая кампания модуля» — там же).
- **Паспорт.** Предъявление — будущий модуль `passport`, а не досье ([digital-passport.md](../../../docs/roadmap/metrics/digital-passport.md), «Модуль `passport`»).
- **Направление зависимостей.** Источники фактов о потребителях не знают — `stream` и `questionnaire` в том числе (metrics-system, п. 5): зависеть будет досье от них, а не они от досье. Сейчас `dependsOn` пуст.

## 4. Куда растёт

Агрегаты, хранилище и операции появятся с треком досье (README). Что предстоит — агрегация по модулю и студенту, формулы, порог достоверности ([stages.md](../../../docs/roadmap/stages.md), «Продукт: инициативы»); формулы и порог записаны только в [metrics-conception.md](../../../docs/roadmap/metrics/metrics-conception.md) § 6, в коде их нет. Поток данных от завершения модуля или сессии до паспорта — [metrics-system.md](../../../docs/roadmap/metrics/metrics-system.md), «Поток данных». От досье зависят будущие `passport` и `contribution` (stages.md, «Продукт: инициативы»).

Не решено: какие агрегаты у досье, хранит ли оно сводку или считает её по запросу, на какие события подписывается.
