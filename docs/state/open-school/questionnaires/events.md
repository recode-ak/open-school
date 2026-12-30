<!-- dmg-core docs gen — не править -->

# События — [Анкеты (open-polis)](index.md) (внешний модуль)

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="round/closed"></a>Круг закрыт `open-school/questionnaires/round/closed` | Круг кончился, ответы открыты: они в getRound. Слышит приложение, которое его открыло. Весть о круге одна; доставка — не меньше одного раза, повтор узнают по roundId. Задачи круга закрываются следом и могут отстать от вести. | name: questionnaires.round.closed; exposed: true; payload: { app: string — Приложение, которое открыло круг; roundId: string (uuid) — Идентификатор круга; polisId: string (uuid) — Идентификатор полиса, где идёт круг } | ← Публикует: [Закрыть круг](closeRound.md) (внешний модуль), [Закончить ответ](finishAnswer.md) (внешний модуль)<br>← Подписана на: [Сказать о закрытом круге отзывов](../peer-review/index.md#tellRound), [Решить желание по концу анкеты](../wish/index.md#settleCourseWish) |
