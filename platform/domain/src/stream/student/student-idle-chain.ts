import type { Timestamp } from 'dmg-core';
import type {
  StudentNoticeKind,
  StudentState,
  StudyPause,
} from './student.state';
import {
  type IdleState,
  INACTIVITY_SWEEP_AT,
  type InactivityFacts,
  LAPSE_STEP_DAYS,
  type LapseOutlook,
  REPORT_AFTER_DAYS,
  REPORT_AFTER_PAUSE_DAYS,
  type StalledSweep,
  WARN_AFTER_DAYS,
  WARN_NOT_STARTED_AFTER_DAYS,
} from './student.types';
import type {
  DueNotices,
  IdleRecord,
  LapseStep,
} from './student-idle-chain.types';
import { StudyPauses } from './study-pauses';
import type { PauseMentorTold } from './study-pauses.types';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Простой записи и цепочка «перестал учиться» — одно правило для обхода
 * (`noticeInactivity`, `recordLapse`), чтений простоя и паузы: дни без
 * занятий за вычетом пауз, отметки обхода, «Напомнить позже», предупреждения
 * о записи и их сроки. Строится из записи и последней активности, которую
 * считает агрегат (`StudentAr.lastActivityAt`). Только читает; меняет
 * цепочку `StudentAr`.
 */
export class StudentIdleChain {
  constructor(
    private readonly state: IdleRecord,
    private readonly lastActivityAt: Timestamp | undefined,
    /** Последнее занятие (`StudentAr.lastStudyAt`): нет — с запуска не учился. */
    private readonly lastStudyAt: Timestamp | undefined,
  ) {}

  /**
   * Точка отсчёта бездействия: позднее из последней активности и `activeSince`
   * (запуск потока, одобрение заявки, возврат в поток) — вернувшийся не
   * «бездействует» с давнего шага. Нет ни того, ни другого — `undefined`.
   */
  idleSince(): Timestamp | undefined {
    const last = this.lastActivityAt;
    const { activeSince } = this.state;
    if (last === undefined) return activeSince;
    return activeSince === undefined ? last : Math.max(last, activeSince);
  }

  /**
   * Пора ли обходу тронуть простой: сообщить студенту или ментору,
   * предупредить о записи «перестал учиться» или снять недействительные
   * предупреждения (правило — `dueNotices`).
   */
  needsInactivityNotice(at: Timestamp, facts: InactivityFacts): boolean {
    return this.dueNotices(at, facts).pending;
  }

  /**
   * Пора ли записать «перестал учиться»: простой идёт, предупреждения
   * студенту и ментору действительны (простой не меньше срока потока) и от
   * предупреждения ментору прошло не меньше 2 полных дней.
   */
  lapseDue(at: Timestamp, facts: InactivityFacts): boolean {
    const warnings = this.validLapseWarnings(at, facts);
    return (
      this.idleGoes(at, facts) &&
      warnings?.mentorAt !== undefined &&
      this.fullDays(warnings.mentorAt, at) >= LAPSE_STEP_DAYS
    );
  }

  /**
   * Прогноз цепочки срока на момент `at`: учёба идёт (`studyGoes`) и есть
   * `idleSince()` — иначе нет. На паузе — как если бы студент не вернулся к
   * её концу (К6). Предупреждение студенту — действительное или ближайший
   * обход, когда время без занятий (без пауз) дойдёт до срока, но не раньше
   * конца идущей паузы; ментору — ближайший обход через 2 дня после
   * предупреждения (или уже было); запись — ближайший обход через 2 дня после
   * ментора. Даты — моменты обхода (`INACTIVITY_SWEEP_AT`). На паузе
   * сообщение ментору о записи падает на день, когда ментор узнает о простое
   * (`idleState.mentorLearnsAt`), если время без занятий уже дошло до срока:
   * тогда в этот день ему придёт сообщение, а не дело (`quiet`).
   */
  lapseOutlook(
    at: Timestamp,
    facts: InactivityFacts,
  ): LapseOutlook | undefined {
    const idle = this.idleMs(at);
    if (!this.studyGoes(facts) || idle === undefined) return undefined;
    const warnings = this.validLapseWarnings(at, facts);
    const step = LAPSE_STEP_DAYS * DAY_MS;
    const from = this.pauseAt(at)?.until ?? at;
    const left = Math.max(0, facts.idleTermDays * DAY_MS - idle);
    const warnAt = warnings?.studentAt ?? this.nextSweep(from + left);
    const mentorAt = warnings?.mentorAt ?? this.nextSweep(warnAt + step);
    return {
      warnAt,
      warned: warnings !== undefined,
      mentorAt,
      recordAt: this.nextSweep(mentorAt + step),
    };
  }

  /**
   * Откроет ли ближайший обход не раньше `at` дело «Учёба стоит» (студенту
   * не сообщено или пауза кончилась сроком) — тем же правилом, что обход
   * (`dueNotices`), на момент самого обхода, а не `at`: 2 дня 18 часов в 21:00
   * к обходу в 04:00 — уже 3 дня. Нет — `undefined`. Чтение для скрипта
   * проверки выпуска; своих порогов нет.
   */
  stalledSweep(
    at: Timestamp,
    facts: InactivityFacts,
  ): StalledSweep | undefined {
    const sweepAt = this.nextSweep(at);
    const due = this.dueNotices(sweepAt, facts);
    return due.student || due.pauseEnd
      ? { sweepAt, days: due.days }
      : undefined;
  }

  /**
   * Ждёт ли дело «Учёба стоит» студента: простой идёт и обход уже сообщил
   * студенту. По отметке, а не по дням: сверка раньше обхода в день порога
   * дело не заводит — «Новое дело» приносит обход.
   */
  stalledCase(facts: InactivityFacts): boolean {
    return (
      this.studyGoes(facts) &&
      this.noticedAt('inactivity_warn_student') !== undefined
    );
  }

  /**
   * Ждёт ли дело ментора «не занимается»: простой идёт, обход сообщил
   * ментору и «Напомнить позже» не глушит — решения нет, или у него есть срок и
   * отметка ментора новее решения (обход сообщил снова, когда срок вышел).
   */
  idleCase(facts: InactivityFacts): boolean {
    const mentorAt = this.noticedAt('inactivity_warn_mentor');
    if (!this.studyGoes(facts) || mentorAt === undefined) return false;
    const keep = this.state.mentorKeep;
    return (
      keep === undefined || (keep.until !== undefined && mentorAt > keep.at)
    );
  }

  /**
   * Простой на момент `at`: полные дни без пауз, ждут ли дела студента и
   * ментора, отметки обхода, решение «Напомнить позже», прогноз цепочки срока;
   * когда узнает ментор, пока ему не сообщено: на паузе — обход через 2
   * полных дня после её конца, иначе — день дела без паузы (`mentorDueAt`);
   * конец паузы простоя — одно чтение для карточек дел.
   */
  idleState(at: Timestamp, facts: InactivityFacts): IdleState {
    const studentNoticedAt = this.noticedAt('inactivity_warn_student');
    const mentorNoticedAt = this.noticedAt('inactivity_warn_mentor');
    const keep = this.state.mentorKeep;
    const lapse = this.lapseOutlook(at, facts);
    const current = this.pauseAt(at);
    const mentorLearnsAt =
      mentorNoticedAt !== undefined || !this.studyGoes(facts)
        ? undefined
        : current === undefined
          ? this.mentorDueAt(at)
          : this.nextSweep(current.until + REPORT_AFTER_PAUSE_DAYS * DAY_MS);
    const pauseInIdleUntil = this.pauseInIdle(at)?.until;
    const notStartedDays = this.notStartedDays(at, facts);
    return {
      days: this.inactiveDays(at),
      stalled: this.stalledCase(facts),
      idle: this.idleCase(facts),
      ...(studentNoticedAt === undefined ? {} : { studentNoticedAt }),
      ...(mentorNoticedAt === undefined ? {} : { mentorNoticedAt }),
      ...(keep === undefined ? {} : { keep: { ...keep } }),
      ...(lapse === undefined ? {} : { lapse }),
      ...(mentorLearnsAt === undefined ? {} : { mentorLearnsAt }),
      ...(pauseInIdleUntil === undefined ? {} : { pauseInIdleUntil }),
      ...(notStartedDays === undefined ? {} : { notStartedDays }),
    };
  }

  /**
   * Записан до запуска и с запуска ни одного занятия: `activeSince` — момент
   * запуска потока (`facts.launchedAt`; принятый в идущий поток и
   * возвращённый активны с приёма или возврата), занятий нет. Поток без
   * момента запуска (запущен до поля) — нет.
   */
  private notStarted(facts: InactivityFacts): boolean {
    const { launchedAt } = facts;
    return (
      launchedAt !== undefined &&
      this.state.activeSince === launchedAt &&
      this.lastStudyAt === undefined
    );
  }

  /**
   * Сутки от запуска до `at` вверх — для текста «поток идёт N дн., а учёба ещё
   * не начата» (38 ч → 2); не «не начинал» (`notStarted`) — `undefined`.
   */
  private notStartedDays(
    at: Timestamp,
    facts: InactivityFacts,
  ): number | undefined {
    const { launchedAt } = facts;
    if (launchedAt === undefined || !this.notStarted(facts)) return undefined;
    return Math.ceil(Math.max(0, at - launchedAt) / DAY_MS);
  }

  /**
   * С какого дня простоя студенту дело «Учёба стоит»: не начинал —
   * `WARN_NOT_STARTED_AFTER_DAYS` (первый обход после целых суток от запуска),
   * иначе — `WARN_AFTER_DAYS`.
   */
  private warnAfterDays(facts: InactivityFacts): number {
    return this.notStarted(facts)
      ? WARN_NOT_STARTED_AFTER_DAYS
      : WARN_AFTER_DAYS;
  }

  /**
   * Время без занятий на момент `at`, мс: от `idleSince()` минус время пауз
   * этого простоя (`StudyPauses.pausedMs`). Нет `idleSince()` — `undefined`:
   * запасное значение у каждого потребителя своё (обход — от зачисления,
   * состав — 0). Читают обход простоя, `getStudentIdle` и состав потока —
   * одно вычисление на всех.
   */
  idleMs(at: Timestamp): number | undefined {
    const since = this.idleSince();
    if (since === undefined) return undefined;
    return (
      at - since - StudyPauses.pausedMs(this.state.pauses ?? [], since, at)
    );
  }

  /**
   * Полных дней без занятий на момент `at`: по `idleMs`, нет `idleSince()` —
   * от зачисления, как до пауз.
   */
  inactiveDays(at: Timestamp): number {
    const ms = this.idleMs(at) ?? at - this.state.enrolledAt;
    return Math.floor(ms / DAY_MS);
  }

  /**
   * Кому обходу пора сообщить о простое в `at`. Простой идёт (`idleGoes`) и
   * дней без пауз не меньше порога: студенту — с 3-го дня (записан до запуска
   * и не начинал — с первых целых суток от запуска, `warnAfterDays`), если в этот
   * простой не сообщено; ментору — с 7-го (была пауза в простое — через 2
   * полных дня после её конца), если не сообщено или срок «Напомнить позже» вышел
   * (`until ≤ at`), а отметка не новее решения. Истёкшую незакрытую паузу
   * обход закрывает (`close`); если простой идёт и она в нём — её конец
   * ставит отметку студенту вместо `inactivityWarning` (`pauseEnd`). Ждущему
   * итога, зачисленному и в неидущем потоке — никому; выданные отметки
   * остаются. Шаг цепочки срока — `lapseStep`.
   */
  dueNotices(at: Timestamp, facts: InactivityFacts): DueNotices {
    const days = this.inactiveDays(at);
    const idle = this.idleGoes(at, facts);
    const goes = idle && days >= this.warnAfterDays(facts);
    const pauses = this.state.pauses ?? [];
    const close = StudyPauses.expiredOf(pauses, at);
    const inIdle = this.pauseInIdle(at);
    const pauseEnd = idle && close !== undefined && close === inIdle;
    const mentorDue =
      inIdle === undefined
        ? goes && days >= REPORT_AFTER_DAYS
        : idle &&
          this.fullDays(StudyPauses.endOf(inIdle), at) >=
            REPORT_AFTER_PAUSE_DAYS;
    const mentorAt = this.noticedAt('inactivity_warn_mentor');
    const keep = this.state.mentorKeep;
    const keepExpired =
      keep?.until !== undefined &&
      keep.until <= at &&
      mentorAt !== undefined &&
      mentorAt <= keep.at;
    const lapse = this.lapseStep(at, days, facts);
    const student =
      goes &&
      !pauseEnd &&
      this.noticedAt('inactivity_warn_student') === undefined;
    const mentor = mentorDue && (mentorAt === undefined || keepExpired);
    return {
      days,
      student,
      mentor,
      ...(lapse === undefined ? {} : { lapse }),
      ...(close === undefined ? {} : { close }),
      pauseEnd,
      pending: student || mentor || lapse !== undefined || close !== undefined,
    };
  }

  /** Когда обход сообщил о простое — студенту или ментору; не сообщал — `undefined`. */
  noticedAt(kind: StudentNoticeKind): Timestamp | undefined {
    return this.state.notices?.find((n) => n.kind === kind)?.sentAt;
  }

  /**
   * Цепочка простоя непуста: есть отметка обхода, решение «Напомнить позже» или
   * предупреждение о записи «перестал учиться».
   */
  hasIdleChain(): boolean {
    return (
      (this.state.notices?.length ?? 0) > 0 ||
      this.state.mentorKeep !== undefined ||
      this.state.lapseWarnings !== undefined
    );
  }

  /**
   * Предупреждения о записи, пока действительны: простой не меньше срока
   * потока. Срок увеличили и простой стал меньше — недействительны (обход их
   * снимет).
   */
  validLapseWarnings(
    at: Timestamp,
    facts: InactivityFacts,
  ): StudentState['lapseWarnings'] {
    const warnings = this.state.lapseWarnings;
    return this.inactiveDays(at) >= facts.idleTermDays ? warnings : undefined;
  }

  /**
   * Пауза нынешнего простоя в `at` (`StudyPauses.inIdleOf`): кончилась
   * сроком после начала простоя, занятий после неё не было. Читают и правила
   * простоя, и состав с карточкой («не считая паузы»).
   */
  pauseInIdle(at: Timestamp): StudyPause | undefined {
    const since = this.idleSince();
    return since === undefined
      ? undefined
      : StudyPauses.inIdleOf(this.state.pauses ?? [], since, at);
  }

  /**
   * Что сообщить ментору о паузе `target` (продлеваемой; нет — новой) с
   * концом `until` (правило 11): ментору сообщён конец — любой его сдвиг
   * (и раньше, и ниже порога: у ментора неверная дата), тот же — ничего; не
   * сообщён — впервые, если пауза заходит за день дела ментору без неё
   * (`mentorDueAt`).
   */
  mentorTold(
    target: StudyPause | undefined,
    until: Timestamp,
    at: Timestamp,
  ): PauseMentorTold {
    const told = target?.mentorToldUntil;
    if (told !== undefined) return told === until ? 'none' : 'moved';
    return until > this.mentorDueAt(at, target) ? 'first' : 'none';
  }

  /**
   * День дела ментору без паузы `without` (правило 11) — тот же порог, что
   * у обхода (`dueNotices`): ментору сообщено — момент отметки (прошёл);
   * была другая пауза в нынешнем простое — обход через 2 полных дня после её
   * конца; иначе — обход, когда от начала простоя станет 7 полных суток (нет
   * начала — от зачисления, как у обхода).
   */
  mentorDueAt(at: Timestamp, without?: StudyPause): Timestamp {
    const noticed = this.noticedAt('inactivity_warn_mentor');
    if (noticed !== undefined) return noticed;
    const prior = this.pauseInIdleBefore(at, without);
    if (prior !== undefined) {
      return this.nextSweep(
        StudyPauses.endOf(prior) + REPORT_AFTER_PAUSE_DAYS * DAY_MS,
      );
    }
    const since = this.idleSince() ?? this.state.enrolledAt;
    return this.nextSweep(since + REPORT_AFTER_DAYS * DAY_MS);
  }

  /**
   * Пауза нынешнего простоя в `at`, кроме `without`: для продлеваемой паузы
   * — прошлая перед ней (`StudyPauses.inIdleOf` списка без неё).
   */
  pauseInIdleBefore(
    at: Timestamp,
    without: StudyPause | undefined,
  ): StudyPause | undefined {
    const since = this.idleSince();
    if (since === undefined) return undefined;
    const list = (this.state.pauses ?? []).filter((p) => p !== without);
    return StudyPauses.inIdleOf(list, since, at);
  }

  /**
   * Учёба идёт: запись учится, поток идёт и итога она не ждёт. Дела простоя
   * (`stalledCase`, `idleCase`) смотрят только сюда: на паузе отметок нет —
   * взятие паузы их сняло, а обход на паузе их не ставит (`idleGoes`).
   */
  private studyGoes({
    awaitsOutcome,
    streamRunning,
  }: InactivityFacts): boolean {
    return this.state.status === 'active' && streamRunning && !awaitsOutcome;
  }

  /** Простой идёт в `at`: учёба идёт (`studyGoes`) и запись не на паузе. */
  private idleGoes(at: Timestamp, facts: InactivityFacts): boolean {
    return this.studyGoes(facts) && this.pauseAt(at) === undefined;
  }

  /**
   * Шаг цепочки срока без занятий в `at`. Предупреждения есть, а простой
   * меньше срока (срок увеличили) — тихий сброс. Иначе нужен идущий простой с
   * моментом начала (`idleSince`; нет — цепочки нет): дней не меньше срока и
   * предупреждения нет — студенту; студенту было не меньше 2 полных дней
   * назад, ментору нет — ментору. Шаги — от фактических предупреждений.
   */
  private lapseStep(
    at: Timestamp,
    days: number,
    facts: InactivityFacts,
  ): LapseStep | undefined {
    const warnings = this.state.lapseWarnings;
    if (warnings !== undefined && days < facts.idleTermDays) return 'reset';
    if (!this.idleGoes(at, facts) || this.idleSince() === undefined) {
      return undefined;
    }
    if (warnings === undefined) {
      return days >= facts.idleTermDays ? 'student' : undefined;
    }
    const mentorDue =
      warnings.mentorAt === undefined &&
      this.fullDays(warnings.studentAt, at) >= LAPSE_STEP_DAYS;
    return mentorDue ? 'mentor' : undefined;
  }

  /** Полных суток от `from` до `at`. */
  private fullDays(from: Timestamp, at: Timestamp): number {
    return Math.floor((at - from) / DAY_MS);
  }

  /** Первый момент обхода (`INACTIVITY_SWEEP_AT` по UTC) не раньше `t`. */
  private nextSweep(t: Timestamp): Timestamp {
    const day = new Date(t);
    const sweep = Date.UTC(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate(),
      INACTIVITY_SWEEP_AT.hour,
      INACTIVITY_SWEEP_AT.minute,
    );
    return sweep >= t ? sweep : sweep + DAY_MS;
  }

  /** Идущая в `at` пауза записи (`StudyPauses.currentOf`). */
  private pauseAt(at: Timestamp): StudyPause | undefined {
    return StudyPauses.currentOf(this.state.pauses ?? [], at);
  }
}
