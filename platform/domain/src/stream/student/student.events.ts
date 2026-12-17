import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { AbandonDetailsVo, MODULE_OUTCOMES } from './student.state';
import { SessionSummaryVo } from './student.types';

/**
 * События студента потока. Публикует UoW агрегата `StudentAr`; отметки
 * простоя, предупреждения о записи «перестал учиться» и саму запись — Job
 * `inactivitySweep` (дела и сообщения по ним — реакции и уведомления).
 */
export const StudentEvents = EventDef.define('stream.student', {
  enrolled: {
    label: 'Студент зачислен',
    description:
      'Пользователь зачислен на поток. Курс модуля потребитель резолвит через модуль курсов.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      moduleId: F.uuid('модуля потока'),
    }),
  },
  requested: {
    label: 'Подана заявка в идущий поток',
    description:
      'Пользователь вошёл в уже идущий поток: создана запись-заявка, решение за ментором потока. Потребитель — дело «заявка в поток» ментору (задачи).',
    payload: v.object({
      studentId: F.uuid('записи-заявки'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
    }),
  },
  requestApproved: {
    label: 'Заявка в идущий поток принята',
    description:
      'Ментор потока принял заявку: запись учится с первого шага снимка потока. Событие enrolled при этом не публикуется. Потребитель — реализация желаний по модулю.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      moduleId: F.uuid('модуля потока'),
    }),
  },
  requestDeclined: {
    label: 'Заявка в идущий поток отклонена',
    description:
      'Ментор потока отклонил заявку с причиной: запись закрыта, повторная заявка — новой записью. Потребитель — уведомление заявителю с причиной.',
    payload: v.object({
      studentId: F.uuid('записи-заявки'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      reason: F.string('Причина отказа'),
    }),
  },
  completed: {
    label: 'Студент завершил модуль потока',
    description:
      'Ментор впервые поставил исход модуля: пройден (advanced), пройден, но не освоен (not_advanced) или не пройден (unfinished). Смена исхода — событие outcomeChanged, не это. Потребители — окна отзывов о судьбе студента, сообщение об итоге и закрытие дела «Пора поставить итог».',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      moduleId: F.uuid('завершённого модуля'),
      outcome: F.picklist(MODULE_OUTCOMES, 'исхода завершения'),
    }),
  },
  outcomeChanged: {
    label: 'Ментор сменил исход модуля',
    description:
      'Ментор сменил уже поставленный исход модуля на другой; повтор того же исхода события не даёт, первая постановка — событие completed. Несёт новый и прежний исход.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      moduleId: F.uuid('модуля потока'),
      outcome: F.picklist(MODULE_OUTCOMES, 'нового исхода модуля'),
      previousOutcome: F.picklist(MODULE_OUTCOMES, 'прежнего исхода модуля'),
    }),
  },
  programFinished: {
    label: 'Студент прошёл программу модуля',
    description:
      'Студент сам отметил последний шаг программы потока — пора поставить исход. Зачёт шагов синхронизацией контента события не даёт. Потребители — дело ментору «Пора поставить итог» и закрытие дел простоя.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
    }),
  },
  nextPreferenceChosen: {
    label: 'Студент выбрал, что дальше',
    description:
      'Выпускник потока выбрал или сменил пожелание о следующем шаге обучения (дальше, повторить, не решил); смена исхода ментором сбрасывает выбранное в «не решил». Потребители — пересчёт оснований членства в группе студентов и желание пройти следующий или тот же модуль.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      moduleId: F.uuid('модуля потока'),
      preference: F.picklist(
        ['wants_next', 'wants_repeat', 'undecided'],
        'пожелания о следующем шаге обучения',
      ),
    }),
  },
  abandoned: {
    label: 'Студент ушёл с учёбы',
    description:
      'Студент ушёл с потока: сам (self) или записью платформы по сроку без занятий (platform); mentor — в прежних записях; cause — причина ухода.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      who: AbandonDetailsVo.entries.who,
      cause: AbandonDetailsVo.entries.cause,
    }),
  },
  reinstated: {
    label: 'Студент возвращён в поток',
    description:
      'Ментор потока вернул выбывшего студента в идущий поток: запись снова учится с прежними шагами, причина ухода снята, бездействие считается от возврата.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
    }),
  },
  inactivityWarning: {
    label: 'Студент не занимается',
    description:
      'Студент не занимался 5 полных дней в идущем потоке: один раз на простой. Публикует Job inactivitySweep; потребитель — дело «Учёба стоит» студенту.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
      days: F.int('полных дней без активности'),
    }),
  },
  inactivityReported: {
    label: 'Ментору сообщено: студент не занимается',
    description:
      'Студент не занимался 7 полных дней в идущем потоке: с 7-го дня один раз на простой и снова, когда истёк срок решения ментора «Оставить». Публикует Job inactivitySweep; потребитель — дело ментору «не занимается».',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
      days: F.int('полных дней без активности'),
    }),
  },
  lapseWarning: {
    label: 'Студенту: скоро запишем «перестал учиться»',
    description:
      'Простой дошёл до срока без занятий потока: один раз на простой. Публикует Job inactivitySweep; потребитель — предупреждение студенту.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
      days: F.int('полных дней без активности'),
    }),
  },
  lapseReported: {
    label: 'Ментору: скоро запишем «перестал учиться»',
    description:
      'Через 2 и более полных дня после предупреждения студенту простой всё идёт: один раз на простой. Публикует Job inactivitySweep; потребитель — предупреждение ментору.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
      days: F.int('полных дней без активности'),
    }),
  },
  mentorKept: {
    label: 'Ментор оставил студента в потоке',
    description:
      'Ментор потока решил «Оставить» студента, который не занимается: со сроком напоминания или без. Потребители — закрытие дела ментора и уведомление студенту.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
      until: v.optional(
        F.timestamp('с какого момента напомнить ментору; нет — без срока'),
      ),
    }),
  },
  pauseTaken: {
    label: 'Студент взял паузу',
    description:
      'Студент сам взял новую паузу в учёбе: пока она идёт, о простое не пишут; цепочка простоя снята. Потребитель — закрытие дел простоя.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
      until: F.timestamp('конца паузы: начало дня школы после последнего дня'),
      lastDay: F.string('Последний день паузы — ГГГГ-ММ-ДД дня школы'),
      number: F.int('Номер паузы в потоке, с 1'),
    }),
  },
  pauseExtended: {
    label: 'Пауза продлена',
    description:
      'Студент продлил идущую паузу: конец сдвинут от прежнего. Потребитель — закрытие дел простоя.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
      until: F.timestamp(
        'нового конца паузы: начало дня школы после последнего дня',
      ),
      lastDay: F.string('Новый последний день паузы — ГГГГ-ММ-ДД дня школы'),
      wasLastDay: F.string('Прежний последний день паузы — ГГГГ-ММ-ДД'),
      number: F.int('Номер паузы в потоке, с 1'),
      extensions: F.int('Сколько раз пауза продлена, с этим продлением'),
    }),
  },
  studyResumed: {
    label: 'Учёба возобновлена',
    description:
      'Студент отметил шаг, начал, продолжил или вернул занятие при непустой цепочке простоя (отметки или решение «Оставить») или на идущей паузе: цепочка сброшена, пауза кончилась. Потребитель — закрытие дел простоя.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('студента'),
      streamId: F.uuid('потока'),
    }),
  },
  leftGroup: {
    label: 'Студент ушёл из группы студентов',
    description:
      'Студент покинул группу студентов школы (вышел сам или исключён администратором группы). Статус записи не меняется: уход из группы — не уход с потока.',
    payload: v.object({
      streamId: F.uuid('потока'),
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
    }),
  },
  alumniRemoved: {
    label: 'Выпускника убрали из группы студентов',
    description:
      'Организатор школы при пересмотре выпускников убрал запись из группы: основания у неё больше нет. Потребитель — реакция исключения из сообщества.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
    }),
  },
  sessionReminder: {
    label: 'Занятие скоро закроется',
    description:
      'Студент давно ничего не делал в открытом занятии: до автозакрытия осталось minutesLeft минут (напоминания за 20 и за 10 минут, каждое — один раз). Публикует Job sessionSweep.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      minutesLeft: F.int('Минут до автозакрытия занятия'),
    }),
  },
  sessionTimedOut: {
    label: 'Занятие закрыто по таймеру',
    description:
      'Занятие закрыто по бездействию: окончание — последнее действие студента. Несёт итог, таймер занятия, окно возврата и срок, до которого занятие можно вернуть. Публикует Job sessionSweep.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      ...SessionSummaryVo.entries,
      idleMinutes: F.int('Минут без действий до автозакрытия (снимок занятия)'),
      returnableUntil: F.timestamp('до которого занятие можно вернуть'),
      returnWindowMinutes: F.int(
        'Минут от автозакрытия до срока возврата — окно возврата занятия',
      ),
    }),
  },
  sessionClosed: {
    label: 'Занятие закончено',
    description:
      'Занятие закрыл сам студент (self — «Закончить», начало или возврат занятия в другом потоке) или его закрыл последний шаг программы (program_end). Несёт итог занятия.',
    payload: v.object({
      studentId: F.uuid('записи студента'),
      userId: F.uuid('пользователя'),
      streamId: F.uuid('потока'),
      closedBy: F.picklist(
        ['self', 'program_end'],
        'Кто закрыл занятие: сам студент или конец программы',
      ),
      ...SessionSummaryVo.entries,
    }),
  },
});
