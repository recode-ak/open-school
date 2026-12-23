# Бриф Ф3. Telegram наружу

Места и пробы — на `283034c35`; в `89a8c2c87` поиски те же. Начни с повтора поисков раздела 2: не сошлось — возврат tech-lead'у.

## 1. Цель и режим

Обычный ответ о человеке — без номера и ника; экраны с контактом спрашивают ник отдельно (К-3, К-6). Режим — **поведение сохраняется**; ник закрывается гостю.

## 2. Границы

Узлы — [user](../../../../docs/state/open-school/user/index.md) и экраны ниже.

| Признак | Команда | Найдено |
|---|---|---|
| А. номер и ник в коде | `git grep -nE '\.(telegramId\|nick)\b' -- '*.ts' ':!*.test*.ts' ':!*.fixture.ts' ':!runners/bot/tests' ':!platform/domain/src/user' ':!backend/user'` | 21 строка; из ответов `user` — `profile-person.ts:18`, `group-outsiders.scode.ts:118`, `open-school-caller-resolver.ts:83`; прочее — показ, примеры, адреса |
| Б. экраны, получающие ник | `git grep -lE 'ProfilePerson\.of\(\|\?\.nick' -- 'frontend/*.scode.ts'` | 10 |
| В. номер во фронте | `git grep -n telegramId -- frontend platform/ui` | 27 строк, 20 файлов: миры и `wish-invited` |

**Восемь экранов.** Def — `platform/ui/src/<m>/<срез>.screen.ts`, код — `frontend/<m>/logic/src/<срез>.scode.ts` и `.scode.test.ts`, вид — `frontend/<m>/chat/src/<срез>.view.ts`. Все — в снимке `open-school-bot.preview.test.ts.snap`; `.view.test.ts` нет у заявки, просьбы и записи.

| Экран | `<m>`: `<срез>` | Мир | Людей (и ников) не читает |
|---|---|---|---|
| профиль | `profile`: `view-profile/profile` | `profile-world` | — |
| приглашение | `courses`: `answer-invite/stream-invite` | `courses-invites` | — |
| заявка | `streams`: `decide-enrollment-request/enrollment-request` | `streams-world` | решена |
| просьба вернуться | `streams`: `decide-return-request/return-request` | `streams-world` | решена |
| запись на поток | `streams`: `enroll-in-stream/stream-enroll` | `streams-world` | смотрит управляющий |
| карточка потока | `streams`: `view-stream/stream-card` | `streams-world` | — |
| без основания | `streams`: `review-outsiders/group-outsiders` | `streams-group-world` | список пуст |
| «Мои задачи» | `tasks`: `view-my-tasks/my-tasks`; ещё снимок `…-task-cards` | `tasks-world` | дел нет, дело о себе, вид `other` |

**Ник не нужен:** история студента (`mentoring`, `student-history`) и карточка студента (`streams`, `student-card`) — виды берут только имя. Ник из примеров их Def убрать: снимок цел (проба).

**Вне фазы:** `roles`, `directChannel`, `updatedAt`, `version` в видах (Ф4); номер в `wish.invited` (spec, раздел 6); виды чата, `PersonVo`, `ContactLinks`.

## 3. Было → станет

Номер в 10 выходах, ник в 11 → в одном и двух (случай 1). Человек и ник одним чтением → двумя. `listUsers` ищет по номеру → не ищет.

## 4. Что уже есть

- Образцы: операция — `getTelegramAddresses`, порог входа — `getUsersByIds`; класс с чтением — `profile-achievements.ts` с `.types.ts` и тестом на `ReadStub`.
- `StubUcPort` срезает поля вне схемы и бросает без ответа: забытый мир — красный.

## 5. Контракты

**Виды** (`user.ar.ts`): `UserView` — запись без `telegramId` и `nick`; `UserPublicView` — без `nick`. `view()` переопределить, поля собрать явно. Новый вопрос `UserAr.telegram()` — `{ telegramId, nick? }`, для операций Telegram.

**`getTelegramNicks`** (`get-telegram-nicks.uc.ts`): query, `callers: ['user']`, `visible: true` (UI-12), `allowAll`, без ошибок; вход `userIds` — до 100; выход `{ nicks: [{ userId, nick }] }` в порядке входа, одним `findByIds`. Ника нет — нет в ответе.

**`getUserByTelegramId`:** выход `{ account: UserView, nick? }`; у `account` — описание (MAN-02). `recognize` отдаёт прежнее `{ caller, nick? }`, `TelegramGuests` не меняется.

**`registerByTelegram`:** выход — тот же `UserView`, сужается вместе с ним. Бот читает только успех; `uuid` нужен Ф4.

**`listUsers`, `UserFilter`, `UserJsonRepo.matching`:** `telegramId` уходит. `findByTelegramId` остаётся.

**`TelegramNicks`** (`frontend/app/src/telegram-nicks.ts`, порт — в `.types.ts`): `static read(read, userIds): Promise<TelegramNicks>`, `of(userId): string | undefined`. Отказ — пусто, без броска. Больше 100 — отказ и имён, и ников; пачек нет, как сейчас.

**`ProfilePerson.of(user, nick?)`:** ник — только из аргумента. До сужения (раздел 12) умолчание — `user.nick`.

**Экран:** `getTelegramNicks` — в `reads`; в `load` ники читаются вместе с людьми, тем же списком uuid. Людей не спрашивают — ников тоже. «Без основания»: профиля нет — ника в строке нет.

Тестам: `accountOf` (`test-app.ts`) — `UserView & { nick? }`, ник из `recognize`; `stored` в `user-uc.fixture.ts` — `snapshot()`: иначе «ник снят» (`sync-nick.uc.test.ts:35`) зелёный всегда.

## 6. Сохраняемое поведение

- Тексты, подсказка «Ника в Telegram нет…», кнопка группы, пометка закрытой лички.
- Отказ чтения ников — экран как без ника: у профиля, приглашения и записи — подсказка и кнопка группы.
- Чтений — плюс одно `getTelegramNicks` на открытие, сколько бы людей ни было; у бота — прежнее одно.

## 7. Случаи

**Красный до кода** (проба):

1. `platform/domain/src/user/user/telegram-outside.test.ts`: по `normalize()` операций `UserModuleDef` — таблица «поле, сторона → операции и `callers`»: номер на выходе — `getTelegramAddresses` (система); ник — `getTelegramNicks` (человек), `getUserByTelegramId` (система); номер на входе — `getUserByTelegramId`, `registerByTelegram` (система). Сейчас 10, 11 и 3. **Тест, а не `docs/state/`:** там вложенные поля свёрнуты — номера в `addresses` и ника в `nicks` не видно.

**Красные отсутствием операции, класса или чтения:**

2. `get-telegram-nicks.uc.test.ts`: порядок входа, один запрос; без ника и неизвестный — нет в ответе; 100 — проходит, 101 — `INPUT_VALIDATION`, выборки нет.
3. `telegram-nicks.test.ts`: два человека — у каждого свой ник; нет в ответе — `undefined`; отказ — пусто; одно чтение с этим входом.
4. `profile-person.test.ts`: ник — из аргумента; нет — ключа нет; ролей и лички нет.
5. `user.ar.test.ts`: `view()` полной записи — всё, кроме номера и ника; `telegram()` с ником и без.
6. Код каждого экрана:
   - ник из `getTelegramNicks` — в данных, **литералом**, а не через `ProfilePerson.of`;
   - отказ — `ready`, ника нет; где есть `community` — кнопка видна;
   - один вызов с тем же списком uuid; где людей не читает (раздел 2) — ни одного.
7. «Без основания»: у двоих разные ники — каждый у своей строки; ник есть, профиля нет — строка без ника.

**Дыра, которую закрывает 6** (проба): без ника в видах у заявки, просьбы и карточки потока не упал ни один тест, у «Моих задач» — только снимок: ожидание собрано тем же `ProfilePerson.of`.

**Зелёные до и после без правок:** снимки, тесты видов, `open-school-app.subject.test.ts`, `streams-group.e2e`; сверка ника — `telegram-guests.test.ts`, `entry.e2e`.

**Правятся поимённо:** списки чтений — `profile.scode.test.ts:174`, `stream-card.scode.test.ts:157`; ответ операции — `open-school-caller-resolver.test.ts`; номер и ник по `stored` — `register-by-telegram.uc.test.ts`; без фильтра — `user.module.test.ts:64`.

**Убыль — 1:** `user.json-repo.test.ts`, «findAll: telegramId» — условия нет.

**Мутации** — после зелёного гейта, фоном: А и Б разом, без `--report`: строки сводит координатор.

```bash
B=<коммит до фазы>
m() { git diff --name-only $B -- "$@" | grep '\.ts$' | grep -vE '\.(test|test-kit|fixture|types|screen)\.ts$' | xargs -r bunx dmg-core mutate --base $B; }
m platform/domain backend/user frontend/{app,profile,courses,tasks} runners/assembly/src  # А
m frontend/streams  # Б
```

Руками: потолок 101 и 99 → 2; `of` отдаёт первый ник → 3, 7; отказ бросает → 3, 6; ник не передан в `ProfilePerson.of` у каждого экрана → 6; `nick` возвращён в `UserPublicView` → 1.

## 8. Критерии приёмки

- Случаи 1–7 зелёные; `git diff --stat -- '*.snap'` пуст.
- Поиск А: из ответов `user` — только резолвер (`nick`); поиск В — только `wish-invited`.
- `docs/state/`: `user/`, восемь экранов, `index.md`; иного нет.
- Гейт — `code=0`; ARC-12, MAN-02, UI-01, UI-11, UI-12, DOM-17.

## 9. Документы

- `backend/user/about.md` — 15 операций, «Чтения», фильтры `listUsers`; `platform/domain/docs/user.md` § 3 — кому ник и номер; `platform/ui/docs/profile.md:29`; `ui-module.md:62` — `TelegramNicks`; D-OS-24, «Telegram» — ник экранам. Def и JSDoc — где «вся запись», `telegramId`, ник из `getUsersByIds`.
- **C-DEBT-100:** остаётся только `listUsers`: `get-user-by-telegram-id.uc.ts` убрать из Места, Корня и заголовка, иначе `arch:check` красный (проба, ARC-12). Снимается в Ф4.

## 10. Данные

Запись, `UserState` и файл не меняются — сужаются ответы. Прежний код читает всё; переноса нет.

## 11. Доступ

Номер — только системе, и в `USER_NOT_FOUND` тоже. Ник — любому зарегистрированному, до 100 за раз, по известному uuid; поиска по нику и номеру у людей нет. Лишнее срезает и схема выхода.

## 12. Комнаты

1. **Opus — образец:** `telegram()`, `getTelegramNicks`, `TelegramNicks`, `ProfilePerson.of` с умолчанием, профиль и его мир; случаи 2–4 и 6 для профиля. Виды прежние, типы и тесты зелёные, снимок состояния — в сужении; коммит.
2. **Sonnet, две комнаты разом** — общих файлов нет:
   - **2а:** пять экранов `streams`, пример `student-card`, миры и тесты `frontend/streams`;
   - **2б:** приглашение, «Мои задачи», `open-school-bot-task-cards.test.ts`, пример `student-history`, миры `mentoring`, `learning`, `peer-review`.

   Профиль в мирах — `UserPublicView` без номера и ника, ники мир хранит отдельно. `docs:gen` и `frontend/app` не трогать. Проверка — свои пакеты; тест карточек дел собирает код `streams` — его после 2а.
3. **Opus, продолжение комнаты 1 — сужение:** виды, `getUserByTelegramId`, фильтр, случаи 1 и 5, умолчание снято, документы, долг, `docs:gen`.
4. **Ревью — Opus**, отдельной комнатой; до него — мутации.

## 13. Риски

Сбой чтения человек увидит как «Ника в Telegram нет» (spec, 4.4).

## 14. Вердикты

- **tech-lead:** согласен — фаза собрана пробой.
- **test-designer:** согласен — дыра закрыта.
- **ui:** согласен — виды и тексты прежние.
- **security-auditor:** согласен — номера у людей нет.

## 15. Сдача

**Комната 1 (Opus), 2026-12-23** — операция, `TelegramNicks`, профиль. Записано координатором с её отчёта; поиски раздела 2 сошлись (21, 10, 27).

**Образец перевода экрана** — профиль (`frontend/profile/logic/src/view-profile/profile.scode.ts`, `.scode.test.ts`, `profile-world.test-kit.ts`, `platform/ui/src/profile/view-profile/profile.screen.ts`):

1. **Def:** `GetTelegramNicksUcDef` — в `reads` рядом с чтением людей; в `description` — что при отказе чтения ника экран как без ника. `data` и действия прежние.
2. **Мир — первым:** профиль людей — **без `nick`**, иначе временное умолчание `ProfilePerson.of` спрячет забытый аргумент; ники — отдельным полем `nicks: Record<uuid, ник>`, менять методом вида `withNick(nick | undefined)`; ответ `GetTelegramNicksUcDef` — по `userIds` входа.
3. **Тест:** ник — литералом; вход `getTelegramNicks` — один вызов с тем же списком uuid, что у людей; отказ (`refuse(CoreErrors.SERVER_INTERNAL.make())`) → `ready`, ключа `nick` нет, `kit.faults` пуст, где есть `community` — кнопка видна; где людей не читают — вызовов нет; в списках всех чтений — `'getTelegramNicks'`.
4. **Красный:** мир и тест готовы, код старый → ника в данных нет.
5. **Код:** `Promise.all([read(GetUsersByIdsUcDef, { userIds }), TelegramNicks.read(read, userIds)])`, затем `ProfilePerson.of(user, nicks.of(user.uuid))`. Проверку `ok` и `try` вокруг ников не писать.
6. Где людей не спрашивают, `TelegramNicks.read` стоит за тем же условием: пустой список класс сам не отсекает.
7. Чтение в помощнике (`mentorOf` у записи, `aboutOf` и `profile` у «Моих задач») — ники читать там же.
8. «Без основания» `ProfilePerson` не использует: ник строки — `nicks.of(row.userId)`, только если профиль найден.
9. JSDoc — ник из `TelegramNicks`. Проверка: убрать второй аргумент `ProfilePerson.of` — тест обязан упасть.

**Красный запуск комнаты 1:** 2, 3 — модулей нет; 4 — ника из аргумента нет; 5 — `telegram` не функция; 6 (профиль) — на старом коде экрана 4 красных.

**Прогоны комнаты 1:** `runners`, `scripts` — 1952/0; `frontend`, `platform`, `backend` — 5733/0. **Поломки руками** — восемь, все пойманы.

**Хвосты для сужения:** умолчание `nick = user.nick`; `getTelegramAddresses` — на `telegram()`, порядок в его тесте совпадает с порядком фейка (проверка порядка, вероятно, ничего не ловит); `user-uc.fixture.ts` — `findByTelegramId` и `stored`; `telegramId` в `personOf` мира профиля.

**Комната 2а (Sonnet)** — пять экранов `streams`, пример `student-card`: `frontend/streams` 921 → 934, убыли нет. Каждый экран красный на старом коде (ника в данных нет); поломка «без второго аргумента», у «без основания» — «ник первого» и «ник без профиля» — поймана.

**Комната 2б (Sonnet)** — приглашение, «Мои задачи», `open-school-bot-task-cards.test.ts`, пример `student-history`, миры `mentoring`, `learning`, `peer-review`: 884/0, карточки дел 85/0. Поломка у обоих экранов поймана; убыли нет.

Профиль в мирах — ровно `UserPublicView`, поэтому ушли ещё `roles`, `updatedAt`, `version`. Тесты отказа и «людей не читает» зелёные и на старом коде: ники он не читал; их держат поломки. `student-card` зовёт `ProfilePerson.of(user)` без ника — так и должно быть: вид его не показывает.

**Сужение (Opus, комната 1)** — виды, `getUserByTelegramId`, фильтр `telegramId`, документы, C-DEBT-100, снимок.

- **Красный запуск:** 1 — номер на выходе у 10 операций, ник — у лишних, номер на входе — `listUsers`; 5 — лишние поля; операции `user` — 7, резолвер — 4.
- **Поломки руками:** девять; две выжили и закрыты тестом — порядок в `getTelegramAddresses` (тест совпадал с порядком фейка) и «`view()` отдаёт сам массив ролей».
- **Прогоны:** `frontend`, `platform`, `backend` — 5754/0; `runners`, `scripts` — 1952/0.
- **Поиски:** А — 17 строк, из ответов `user` ни одной (резолвер берёт ник деструктуризацией); Б — 9, `student-history` берёт только имя; В — `wish-invited`.
- **Снимок:** `user/`, восемь экранов, оглавления четырёх модулей UI (повтор описаний) и корня.

**Убыль — 1:** `user.json-repo.test.ts`, «findAll: telegramId» — условия нет.

**Отступления:** сверх списка раздела 7 правлены тесты операций с новым ответом (`get-user`, `get-my-account`, `get-user-account`, `list-users`, `get-user-by-telegram-id`) и фикстуры, которым номер запретил тип.

**Пробелы:** [мутации](../mutations.md) — убито 31 из 40, выжившие — шум: описания полей, `visible` (держит UI-12), имя операции в тексте внутренней ошибки.
