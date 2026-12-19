# Касания: напоминания и сроки — задачи

Отметки — состояние: по ним работу продолжит новая комната. Исполнитель → история. Новая задача — строкой с причиной в журнале.

## Моделирование

- [x] Сверка с кодом → менеджер → служебная (`reviews/facts.md`)
- [x] Экран до spec, ответ координатора (по таймауту) → менеджер → все
- [x] Истории — 6 комнат персон → user → все
- [x] spec: отбор, критерии, сценарии, голос, модель → product, ux, ui, voice, domain-modeler → все
- [x] Заключительный круг spec: проверка (`reviews/check-spec.md`, 2 круга) и персоны (`reviews/verdict-*.md`); правки владельцев → все
- [x] Ответы человека на В4–В6 (по таймауту, A) → правка spec и образцов → product, ux, voice → все

## Проектирование

- [x] Базовая линия гейта → менеджер → служебная (журнал: pass, 7478 тестов, 30 с)
- [x] План → tech-lead, product, test-designer, data-keeper → все
- [x] Заключительный круг плана — проверка отдельной комнатой (`reviews/check-plan.md`) → tech-lead, product, test-designer, data-keeper → служебная
- [x] Бриф Ф1 (`briefs/1-core.md`) → tech-lead, test-designer → Ф1

## Ф1. Ядро касаний и сводка

- [x] Домен: тесты (красный) → код — поля дела, `TaskAr` (срок, «пора», `remind`, `expire`), `TaskReminders`, события, Def задания, вход `openTasks`/`syncTasks` → test-designer, developer → Алексей US-1, US-5; Ержан US-1, US-3; Бахыт US-1, US-4
- [x] Прикладной: тесты (красный) → код — `RemindTasksJob`, `listMyTasks` без истёкших, `selfTouchedKinds` и сборка, `expiresAt` в делах отзывов → test-designer, developer → те же; Ержан US-5, US-6; Тимур US-4; Айдар US-2, US-3
- [x] UI: тесты и снимки (просмотр разницы до `-u`, сверка с `CI=true`) → код — `tasksReminder`, уход `groupJoinRequestLingeringReminder` → test-designer, developer → те же
- [x] Сдача Ф1: гейт `CI=true bun run check`, сдвиг снимков сверх SC-1, SC-2, SC-3, SC-6 — нет → developer
- [x] Ревью Ф1 — отдельная комната (`reviews/f1-review.md`) → reviewer

## Ф2. Ждущий и потоки

- [x] Бриф Ф2 → tech-lead, test-designer → Ф2
- [x] Домен и прикладной: весть ждущему, `reinstated`, час обхода, «не начинал», по В4 — `expired` → test-designer, developer → Тимур US-1…US-3, US-5; Айдар US-1, US-5, US-6; Айгерим US-1, US-3; Бахыт US-2, US-5; Алексей US-3, US-4; Ержан US-2
- [x] UI: весть ×3, строки хаба, тексты «не начинал», по В4/В5 → test-designer, developer → те же
- [x] Скрипт счёта первого запуска (`scripts/tasks-touches.ts`, только чтение) → developer (Sonnet по образцу) → служебная
- [x] Знание: концепция `task.md`, D-DEBT-55, описание `joinRequestLingered` → documentalist, architect → служебная
- [x] Сдача Ф2: гейт, сдвиг снимков сверх SC-4, SC-5, SC-7…SC-10 — нет → developer
- [ ] Ревью Ф2 — отдельная комната (`reviews/f2-review.md`) → reviewer

## Приёмка и закрытие

- [ ] Полный гейт работы `CI=true bun run check` → менеджер
- [ ] Приёмка глазами пользователя: Тимур, Айдар, Ержан, Алексей; ux → user, ux
- [ ] Итог `summary.md`, release-check «Порядок», строка `CHANGELOG.md` → менеджер
