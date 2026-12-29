/** Час сводок: счёт дня кончается в 22:00 по школе, позже занимаются редко. */
export const SUMMARY_HOUR = 22;

/** Сколько минут занятия без шагов — уже день занятий: короче — открыл и закрыл. */
export const STUDY_DAY_MINUTES = 10;

/** За сколько прошлых дней считается своё среднее — 4 недели. */
export const AVERAGE_DAYS = 28;

/** Меньше стольких дней занятий — среднее случайно, его не показываем. */
export const AVERAGE_MIN_STUDY_DAYS = 3;

/** Как часто вечернее задание проверяет, не пора ли, минут. */
export const SUMMARY_INTERVAL_MINUTES = 10;
/** Как часто задание отчётности пишет и стирает записи в polis. */
export const REPORT_INTERVAL_MINUTES = 10;
/** Час, когда polis собирает свой итог прошедшего дня: запись нужна раньше. */
export const REPORT_DEADLINE_HOUR = 5;
/** Сколько дней повторять начатую и не подтверждённую запись. */
export const REPORT_RETRY_DAYS = 7;
/** За сколько дней ментор видит записи полиса потока. */
export const RECORDS_DAYS = 365;
