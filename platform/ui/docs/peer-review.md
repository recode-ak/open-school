# Отзывы

**Назначение:** зачем UI-модуль `peer-review` человеку, почему написать и прочитать — две сторис, как автор доходит до окна и адресата, почему карточка отзыва одна на все экраны чтения и где границы с потоками, профилем, школой и хабами ролей.

**Текущее состояние:** [docs/state/openSchoolUi/peer-review/](../../../docs/state/openSchoolUi/peer-review/index.md) — сторис, экраны, уведомления и действия из графа; паспорт — [peer-review.ui-module.ts](../src/peer-review/peer-review.ui-module.ts), сторис — [write-reviews](../src/peer-review/write-reviews/write-reviews.story.ts) и [read-scope-reviews](../src/peer-review/read-scope-reviews/read-scope-reviews.story.ts) с экранами и уведомлениями рядом, сторис входа из дел — [write-mentee-review](../src/peer-review/write-mentee-review/write-mentee-review.story.ts) и [write-fate-reviews](../src/peer-review/write-fate-reviews/write-fate-reviews.story.ts) с вкладами рядом, общие экраны окна и ввода — `shared/`, код экранов — `frontend/peer-review/logic`, представление в беседе — `frontend/peer-review/chat`. Перечней здесь нет. Кампания, окно, кто кому пишет и исход субъекта — [концепция доменного модуля](../../domain/docs/peer-review.md); здесь — только то, как это видит человек.

---

## 1. Зачем модуль человеку

Учёба студента в потоке пришла к итогу — домен открывает окно, в котором студент и ментор пишут друг о друге и о соучениках ([домен](../../domain/docs/peer-review.md) § 1, § 5). Человеку нужно две вещи: успеть написать, пока окно открыто, и прочитать, что люди потока сказали друг о друге. Это две цели, и они записаны в `goal` сторис: «чтобы поделиться отзывом и помочь школе стать лучше» (`writeReviews`) и «чтобы увидеть, как участники потока оценивают учёбу и друг друга» (`readScopeReviews`). У них разные входы и разные читатели: пишут только авторы окна, читает любой (`callers: ['user']`, чтения домена отвечают всем одинаково — домен § 6; открытость сведений — D-OS-10).

## 2. Вспомогательный модуль без двери в меню

Кнопки «💬 Отзывы» в главном меню нет: её отвергло D-OS-13 — кнопка, нужная редким, видна всем и ведёт в отказ. Написать отзывы — дело роли, и дверь «✍️ Написать отзывы» стоит на хабе роли и только когда есть что делать: на «🎓 Моя учёба» — при живом окне о самом человеке с адресатами, на «📋 Мои потоки» — при живом окне, где он ментор (`hasReviews` в `frontend/learning/logic/src/my-study/study-hub.scode.ts:167` и `frontend/mentoring/logic/src/my-streams/mentor-streams.scode.ts:129`). Читать отзывы потока ведёт «💬 Отзывы» карточки потока.

Своей сторис, в которую вели бы только корневые, у модуля нет: в `writeReviews` ведут `learning` и `mentoring`, в `readScopeReviews` — `streams` (`grep -rl 'WriteReviewsStoryDef\|ReadScopeReviewsStoryDef' platform/ui/src --include=*.story.ts` — семь файлов: четыре сторис модуля (сторис дел ведут на хаб связью `leads`), `myStudy`, `myStreams`, `viewStream`). Поэтому он вспомогательный, а не раздел (на [странице состояния](../../../docs/state/openSchoolUi/peer-review/index.md) нет строки `section` — у разделов она в конце, `section`: true; признак — `node_modules/dmg-ui/docs/concepts/frontend-layers.md`, «Как это работает», п. 6), и UI-37 он проходит: источников больше одного.

Второй вход — «📋 Мои задачи». Окно отзывов открылось — ментору и субъекту приходит «📋 Новое дело», дело ведёт в свою сторис модуля: ментору «✍️ Написать отзыв» — сразу ввод отзыва подопечному (`writeMenteeReview`), студенту «✍️ Написать отзывы» — окно со списком адресатов (`writeFateReviews`); после записи — назад, откуда пришёл (вклады `mentorReviewTask`, `subjectReviewsTask`, [mentor-review-task.plug.ts](../src/peer-review/write-mentee-review/mentor-review-task.plug.ts), [subject-reviews-task.plug.ts](../src/peer-review/write-fate-reviews/subject-reviews-task.plug.ts)). Дело уходит, когда отзыв записан (студенту — когда написано всем), окно закрылось или его закрыл возврат студента ([домен](../../domain/docs/peer-review.md) § 7). Экраны окна и ввода общие у трёх сторис — они в `shared/` (NM-01). Третий вход — уведомление «Новый отзыв»: карточка этого отзыва в отзывах потока (`links` уведомления, [review-received.notification.ts](../src/peer-review/read-scope-reviews/review-received.notification.ts)).

## 3. Путь автора: хаб → окно → адресат → текст

- **Хаб «💬 Мои отзывы»** — открытые окна автора в обеих ролях, страницами по пять карточек: столько помещается в одно сообщение (`PAGE_SIZE`, `frontend/peer-review/logic/src/write-reviews/review-hub.scode.ts:35`). Окно с единственным адресатом открывается сразу на ввод, минуя список (там же, `:43`). Пустой хаб объясняет, когда окно откроется (`EMPTY_TEXT`, `frontend/peer-review/chat/src/write-reviews/review-hub.view.ts:10`).
- **Окно** — прогресс автора и его адресаты с отметкой «уже написал». Кому можно писать, знает домен (§ 3 доменной концепции); экран список не фильтрует.
- **Адрес не доверенный.** Окно и ввод читают адресатов первыми; чужая и несуществующая кампании дают одно состояние `missing`, факт существования не раскрывается (JSDoc [review-campaign.screen.ts](../src/peer-review/shared/review-campaign.screen.ts), `isAbsent` в `frontend/peer-review/logic/src/shared/campaign-window.ts:24`). Закрытое окно экран узнаёт по остатку 0 дней (`isClosed`, там же, `:32`): статуса «закрыта» в домене нет (домен § 5).
- **Ввод** — текст отправляют сразу сообщением, кнопки «Написать» нет (JSDoc `ReviewInputView`, `frontend/peer-review/chat/src/shared/review-input.view.ts:20`). Повтор перезаписывает: экран цитирует прежний текст, исход — `updated` вместо `sent` ([write-reviews.story.ts](../src/peer-review/write-reviews/write-reviews.story.ts)). Окно, закрывшееся на вводе, — отключённое действие с причиной; отказ окна или адресата при записи перехвачен, экран перечитывается и показывает, что есть сейчас (JSDoc `ReviewInputScreenCode`, `frontend/peer-review/logic/src/shared/review-input.scode.ts:30`).
- **Справка «Как писать отзыв»** — без действий; возврат — «Назад» беседы, а без пути (вход по ссылке) — «↩️ Мои отзывы» (JSDoc [review-guide.screen.ts](../src/peer-review/write-reviews/review-guide.screen.ts)).

**Слова — у вида кампании.** Заголовки, подписи ролей и вводные тексты по паре «роль автора — исход субъекта» берутся из профиля вида кампании; реестр профилей исчерпывающий по контексту, и новый вид кампании не соберётся без своего профиля (JSDoc `CampaignProfiles`, `frontend/peer-review/chat/src/shared/campaign-profiles.ts:5`). Это отражение доменного «новый повод — новый контекст, а не второй вид кампании» (домен § 2). У судьбы в потоке тексты нейтральны по тону, «прошёл» и «не прошёл» читаются одним текстом; записанному платформой («перестал учиться», снимок окна `leftBy`) хаб и окно говорят «перестал учиться», а не «покинул обучение» (JSDoc `StreamFateProfile`, `frontend/peer-review/chat/src/shared/stream-fate-profile.ts:14`). Чем кончилась учёба в карточках дел — итог модуля или уход — одно место, `FateEnding` (`frontend/peer-review/logic/src/shared/fate-ending.ts`).

## 4. Чтение: отзывы потока и одна карточка отзыва

«💬 Отзывы потока» — отзывы по одному, новые сверху, с листанием; кнопка на карточке потока видна, только когда у потока отзывы есть (`reviews` в `frontend/streams/logic/src/view-stream/stream-card.scode.ts:138`). Возврат — «⬅️ К потоку», поэтому у сторис связь `leads` на `viewStream` (JSDoc [read-scope-reviews.story.ts](../src/peer-review/read-scope-reviews/read-scope-reviews.story.ts)). Ссылка уведомления «Новый отзыв» открывает карточку своего отзыва по `reviewId` (`frontend/peer-review/logic/src/read-scope-reviews/review-received.ncode.ts`).

**Карточка одного отзыва — общая** у всех экранов чтения: отзывы потока здесь, «📥 Отзывы» профиля и «Отзывы о школе» школы. Она читается без соседних карточек и заголовка экрана: повод (поток, ментор, срок учёбы), когда написан, кто кому — имя, роль, статус — и текст (схема `ReviewCard`, [review-card.ts](../src/peer-review/shared/review-card.ts)). Статус участника у каждого свой: у автора-студента — снимок исхода на момент отзыва, у субъекта окна — исход кампании, у одногруппника — статус в потоке сейчас (там же, JSDoc `ReviewPersonStatus`). Субъект и его исход в поводе не повторяются: он всегда автор или адресат карточки (там же, JSDoc повода — решение Нурболата, 2026-11-27).

Хозяин карточки — этот модуль: схема — в описании модуля, текст в беседе — кирпич `ReviewCardText` через `frontend/peer-review/chat/src/public.ts` (UI-32); сборка данных карточки — `ReviewCardOf` и `ReviewFeed` в общем пакете фронта `frontend/app/src/review-card.ts`.

## 5. Границы с соседями

- **Домен `peer-review`** — кампании, окна, адресаты, исход и сами отзывы; модуль UI только читает и пишет через UC. Кого и какими словами звать — решение UI: «Новый отзыв» — уведомление UI на событие домена; дела отзывов открывает и закрывает домен, слова карточек — вклады UI ([домен](../../domain/docs/peer-review.md) § 7).
- **`learning`, `mentoring`** — дверь «✍️ Написать отзывы» на хабах ролей (§ 2; [learning.md](./learning.md), [mentoring.md](./mentoring.md)).
- **`streams`** — «💬 Отзывы» карточки потока ведёт сюда, «⬅️ К потоку» — обратно ([streams.md](./streams.md) § 6).
- **`profile`** — отзывы о человеке по потоку и роли адресата — экран профиля `profileReviews`, вход из окон «Студенчество» и «Менторство» ([profile.md](./profile.md) § 3). Здесь — отзывы потока целиком; карточка у обоих одна (§ 4).
- **`school`** — отзывы студентов о менторах школы — экран школы `schoolReviews` на той же карточке ([school.md](./school.md)).
- **`tasks`** — дела «Отзыв о подопечном» и «Отзывы после потока» в «Моих задачах»: место — у `tasks`, вклады и сторис входа — здесь (§ 2; [tasks.md](./tasks.md) § 5).

## 6. Известные пределы и куда растёт

- **Впереди** — «Заполнить анкету» рядом с отзывом, кампании по сессиям ([peer-review-system.md](../../../docs/roadmap/metrics/peer-review-system.md) § 3); новый вид кампании приходит в UI новым профилем текстов (§ 3).
- **Два сообщения ментору на один уход** студента — «Студент покинул учёбу» из `streams` и «📋 Новое дело» об отзыве о подопечном; не решено (DISC-OS-10).
- **Ментор, чьё окно «ушёл» закрыл возврат студента,** читает, что истёк срок, — текст отказа говорит о сроке, а не о возврате (D-DEBT-16).
- **Адрес листания отзывов потока — номер карточки** (`page`, и `reviewId` только для ссылки уведомления — [scope-reviews.screen.ts](../src/peer-review/read-scope-reviews/scope-reviews.screen.ts)), тогда как D-OS-11 велит адрес объекта; расхождение не разобрано (DISC-OS-58).
