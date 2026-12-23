# Задачи

П-n — пункты «Поведение, которое обязано сохраниться», К-n — критерии приёмки [spec](./spec.md). В скобках у шага — модель.

- [x] Модель и план (Opus)
- [x] Заключительный круг spec и плана — отдельной комнатой (Opus): [отчёт](./reviews/spec-plan-check.md), правки внесены
- [x] Ответ о модуле «Участник Open School» — вариант A, Нурболат 2026-12-23
- [x] Саммари — Нурболату: модель, данные и порядок показаны в терминале 2026-12-23, ответил на вопрос о модуле, других замечаний не было

## Ф1. Субъект приложения (П-2; К-1)
- [x] Бриф — [1-subject.md](./briefs/1-subject.md) (Opus)
- [x] Проверка прав насквозь — зелёная до правок (Opus)
- [x] Модуль `member`: `OpenSchoolSubject`, помощник тестов; резолвер; решение проекта (Opus)
- [x] Образец: политика и прикладной модуль `course` (Opus)
- [x] `stream`, `questionnaire`, `home`, `mentoring` и их тесты (Sonnet)
- [x] Бот: `TelegramPeople`, `TelegramGuests`, места, типы (Opus)
- [x] Чистка `UserAr`, документы, снимок состояния (Sonnet)
- [x] Сдача
- [x] Ревью (Opus): [отчёт](./reviews/1-subject.md), правки внесены

## Ф2. Вход и регистрация (П-1; К-2, К-5, К-9)
- [x] Раздел «Доступ» плана глазами security-auditor (Opus): [отчёт](./reviews/plan-access-check.md), правки внесены
- [x] Бриф — [2-entry.md](./briefs/2-entry.md) (Opus)
- [x] `registerByTelegram`, сверка номера у новой записи в хранилище, `getUserByTelegramId`, `listUsers` (Opus)
- [x] `TelegramGuests` без администратора, повтор проигравшей регистрации; `BOT_ADMIN_UUID` удалён, в том числе из `README.md` (Opus)
- [x] Удаление сообщества и `communityChat`; D-DEBT-20, C-DEBT-100 — сузить, снять в Ф4 (Sonnet)
- [x] Сдача
- [x] Ревью (Opus): [отчёт](./reviews/2-entry.md)
- [x] Доработка по ревью: отказ старта, когда файла людей нет, он пуст или битый (Opus)

## Ф3. Telegram наружу (П-3, П-4; К-3, К-6)
- [x] Бриф — [3-telegram-out.md](./briefs/3-telegram-out.md) (Opus)
- [x] Виды без `telegramId` и ника (`roles` и `directChannel` остаются), `getTelegramNicks`; чтение ников; профиль как образец (Opus)
- [x] Остальные семь экранов и тестовые миры (Sonnet)
- [x] Сдача
- [x] Ревью (Opus): [отчёт](./reviews/3-telegram-out.md)

## Ф4. Участник Open School: хранение (П-2, П-3, П-5; К-1, К-7)
- [x] Бриф с разделом «Данные» — [4-member.md](./briefs/4-member.md) (Opus)
- [x] Комната 1, расширить: `MemberAr`, хранилище, операции; `admin` в `user` рядом с прежним (Opus)
- [x] Комната 2а: субъект и резолвер из трёх источников; личка второй командой, случай «не прошла»; доступ к выдаче прав (Opus)
- [x] Комната 2б: `ClosedChannels`, два экрана, рассылка старого бота (Opus)
- [x] Комната 2в: миры и e2e; `MentorRoleScanner` и его строка в `rules.md` удалены (Sonnet)
- [x] Комната 3, сузить: `user` без `roles` и `directChannel`; `OldUserRecord`, отказ записи; аудит и страж на четырёх входах (`main.ts`, `broadcast.ts`, `_app.ts`, `call-app.ts`); пересев фикстур копии; D-DEBT-20, D-DEBT-48, C-DEBT-100, новый долг на снятие (Opus)
- [x] Комната 4: документы, образец `users.json` в `README.md` (Sonnet)
- [x] Сдача
- [x] Ревью: reviewer, data-keeper, security-auditor (Opus): [отчёт](./reviews/4-member.md)
- [ ] Доработка по ревью: пропавший на ходу `members.json`, строка `release.md`, вопросы C-DEBT-100, счёт в отказе стража (Opus)

## Ф5. Перенос живых записей (П-5; К-8)
- [ ] Бриф с разделом «Данные» (Opus)
- [ ] `UserSplit`, `scripts/user-split.ts` и тесты (Opus)
- [ ] Репетиция на копии фикстур кодом `v0.31.0` и новым; читает ли `v0.31.0` беседы новой версии (Opus)
- [ ] `docs/guides/ops/user-split.md` (на него и на `scripts/user-split.ts` ссылается отказ старта; `world.json` в каталоге прода быть не должно) с проверками `deploy.sh` до остановки бота; строки в `release-check.md`, `data.md`, `backup.md` (Opus)
- [ ] Сдача
- [ ] Ревью: reviewer и data-keeper (Opus)

## Закрытие
- [ ] Слияние: в основной копии 4 теста `DataDirAudit` читают `data/fixtures` — до пересева (слово Нурболата: там может быть его мир) они красные
- [ ] Приёмка: кейс живого прогона — первое сообщение нового человека, профиль с ником и без, «Мои задачи» с закрытой личкой, «Участники без основания»
- [ ] Знание оседает: концепции `user` и `member`, определение продукта («Роли», «Модули»), `backend/user/about.md`, D-OS-12 и D-OS-18; строка журнала выпусков
- [ ] Итог (`summary.md`); разбор очередей: D-DEBT-20, D-DEBT-48, C-DEBT-100, DISC-OS-67 (операция выдачи сменила имя); кандидаты — номер Telegram в `wish.invited`, устаревший `backend/course/about.md`
- [ ] Фасилитация
