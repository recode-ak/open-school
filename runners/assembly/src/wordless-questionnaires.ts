import { QuestionnairesModuleDef } from '@o-scl/domain/questionnaires/contract';
import type { Identified } from 'dmg-core';
import { InProcReplayStore, type ModuleFactory } from 'dmg-core/app';

/**
 * Анкеты polis, после которых у школы не остаётся слов ответа. Отсев повторов
 * хранит ответ команды целиком, а в ответе `saveAnswer` — всё сказанное: на
 * диске школы слова лежали бы сутки. Здесь он свой, в памяти, и перезапуск его
 * забывает. Номер запроса человека знает и сервис, но тоже в памяти, до своего
 * перезапуска. Дальше повтор безвреден сам:
 * - `openRound` — круг узнаётся по id, второй раз не заводится; школа зовёт его
 *   от системы, и по номеру такие вызовы не отсеивает никто;
 * - `finishAnswer` — второе «Готово» ничего не меняет, круг закрывается раз;
 * - `saveAnswer` — пишет ответ на вопрос целиком: тот же ничего не меняет, после
 *   «Готово» — отказ. Остаток: повтор старого после нового на тот же вопрос,
 *   когда перезапустились оба, вернёт старый;
 * - `markPeople` — пишет список целиком: тот же ничего не меняет. Остаток тяжелее:
 *   старый список после нового, когда перезапустились оба, снимет добавленного
 *   позже человека и сотрёт сказанное о нём. Школа `markPeople` пока не зовёт.
 *
 * На polis в памяти не надевать: он один на объект `AppContext`, а здесь объект
 * новый — модуль получил бы второй, пустой polis.
 *
 * @see ../tests/open-school-app.rounds.test.ts
 */
export class WordlessQuestionnaires {
  constructor(private readonly questionnaires: ModuleFactory<Identified>) {}

  factory(): ModuleFactory<Identified> {
    return {
      def: QuestionnairesModuleDef,
      create: ({ app, ...deps }) => {
        const replay = new InProcReplayStore({ clock: app.clock });
        return this.questionnaires.create({ ...deps, app: { ...app, replay } });
      },
    };
  }
}
