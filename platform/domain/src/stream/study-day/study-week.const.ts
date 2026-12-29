/** Час недельных сводок, понедельник: утром ментор успеет написать отстающим. */
export const WEEK_SUMMARY_HOUR = 9;

/** С этого часа понедельника не догоняем: поздно, а в 22:00 уже итог дня. */
export const WEEK_SUMMARY_UNTIL_HOUR = 21;

/** Как часто задание проверяет, не пора ли, минут. */
export const WEEK_SUMMARY_INTERVAL_MINUTES = 60;

/** Учебных дней за неделю не больше стольких — «слабо». */
export const WEAK_STUDY_DAYS = 1;

/** Шагов меньше этой доли медианы учившихся — «слабо». */
export const WEAK_STEPS_SHARE = 0.5;
