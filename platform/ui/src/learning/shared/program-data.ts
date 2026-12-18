import { F } from 'dmg-core';
import * as v from 'valibot';

/** Уровень программы в крошках: проект, урок или шаг. */
export const ProgramLevel = v.pipe(
  v.picklist(['project', 'lesson', 'step'], 'уровня программы'),
  v.description('Уровень программы в крошках: проект, урок или шаг'),
);

/** Статус узла программы у студента: пройден, в процессе, закрыт. */
export const ProgramNodeStatus = v.pipe(
  v.picklist(['completed', 'current', 'locked'], 'статуса узла программы'),
  v.description('Статус узла у студента: пройден ✅, в процессе ▶️, закрыт 🔒'),
);

/** Статус узла программы у студента. */
export type ProgramNodeStatusData = v.InferOutput<typeof ProgramNodeStatus>;

/**
 * Признак «📍 Остановился здесь»: у записи, которая уже не учится, текущий шаг
 * дерева — место, на котором человек остановился, а не «в процессе».
 */
export const ProgramStopped = v.pipe(
  v.literal(true),
  v.description('Текущий шаг записи, которая уже не учится'),
);

/** Место уровня в списке родителя: номер с нуля и сколько всего. */
export const ProgramPosition = v.pipe(
  v.object({
    index: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Номер в списке родителя, с нуля'),
    ),
    total: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Сколько элементов в списке родителя'),
    ),
  }),
  v.description('Место уровня в списке родителя'),
);

/** Предок текущего уровня в крошках: уровень, название и место в родителе. */
export const ProgramCrumb = v.pipe(
  v.object({
    level: ProgramLevel,
    title: v.pipe(
      v.string(),
      v.description('Название предка, подогнано до 34 знаков'),
    ),
    position: v.optional(
      v.pipe(
        ProgramPosition,
        v.description('Место предка в списке родителя: у проекта и урока'),
      ),
    ),
  }),
  v.description('Предок текущего уровня программы'),
);

/** Предок текущего уровня программы. */
export type ProgramCrumbData = v.InferOutput<typeof ProgramCrumb>;

/**
 * Крошки: предки текущего уровня от проекта к ближайшему. Текущий уровень
 * крошкой не идёт — у него своё название и место.
 */
export const ProgramCrumbs = v.pipe(
  v.array(ProgramCrumb),
  v.description('Предки текущего уровня, от проекта к ближайшему'),
);

/** Место уровня и соседи по списку родителя — то, что даёт листание. */
export const ProgramPlace = v.pipe(
  v.object({
    position: ProgramPosition,
    prevId: v.optional(
      v.pipe(
        v.string(),
        v.uuid(),
        v.description(
          'Предыдущий элемент списка родителя; нет — уровень первый',
        ),
      ),
    ),
    nextId: v.optional(
      v.pipe(
        v.string(),
        v.uuid(),
        v.description(
          'Следующий элемент списка родителя; нет — уровень последний',
        ),
      ),
    ),
  }),
  v.description(
    'Место уровня в списке родителя: позиция и соседи для листания',
  ),
);

/** Позиция и соседи уровня в списке родителя. */
export type ProgramPlaceData = v.InferOutput<typeof ProgramPlace>;

/** Прогресс по шагам: сколько пройдено и сколько всего. */
export const ProgramStepProgress = v.pipe(
  v.object({
    completed: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Сколько шагов пройдено'),
    ),
    total: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Сколько шагов всего'),
    ),
  }),
  v.description('Прогресс по шагам: пройдено и всего'),
);

/** Прогресс по шагам. */
export type ProgramStepProgressData = v.InferOutput<typeof ProgramStepProgress>;

/**
 * Текущий шаг студента: проект, урок и шаг из дерева прогресса — вход
 * действия «К текущему шагу» и следующий шаг после завершения.
 */
export const ProgramCurrentStep = v.pipe(
  v.object({
    projectId: F.uuid('проекта текущего шага'),
    lessonId: F.uuid('урока текущего шага'),
    stepId: F.uuid('шага текущего'),
  }),
  v.description('Текущий шаг студента по дереву прогресса'),
);

/** Текущий шаг студента. */
export type ProgramCurrentStepData = v.InferOutput<typeof ProgramCurrentStep>;

/**
 * Занятие записи для экранов учёбы: срез `StudySessionView` домена. Открытое
 * занятие, последнее закрытое с итогом и срок возврата — отдаёт UC чтения на
 * «сейчас» (у экрана часов нет, DOM-14).
 */
export const ProgramSession = v.pipe(
  v.object({
    open: v.optional(
      v.pipe(
        v.object({
          startedAt: F.timestamp('начала занятия'),
          lastActionAt: F.timestamp('последнего действия в занятии'),
          idleMinutes: F.int('Минут без действий до автозакрытия'),
        }),
        v.description('Открытое занятие'),
      ),
    ),
    last: v.optional(
      v.pipe(
        v.object({
          startedAt: F.timestamp('начала занятия'),
          endedAt: F.timestamp('окончания занятия'),
          closedBy: v.pipe(
            v.picklist(
              [
                'self',
                'timeout',
                'program_end',
                'record_closed',
                'reconstructed',
              ],
              'кто закрыл занятие',
            ),
            v.description('Кто закрыл занятие'),
          ),
          returned: F.boolean('занятие возвращалось после автозакрытия'),
          durationMinutes: F.int('Полных минут занятия'),
          steps: F.int('Шагов, отмеченных студентом в занятии'),
          idleMinutes: F.int('Снимок таймера занятия'),
        }),
        v.description('Последнее закрытое занятие с итогом'),
      ),
    ),
    returnableUntil: v.optional(
      F.timestamp('до которого последнее занятие можно вернуть'),
    ),
  }),
  v.description('Занятие записи: идёт, последнее закрытое и окно возврата'),
);

/** Занятие записи для экранов учёбы. */
export type ProgramSessionData = v.InferOutput<typeof ProgramSession>;

/** Итог закрытого занятия: длительность и шаги. */
export const ProgramSessionSummary = v.pipe(
  v.object({
    durationMinutes: F.int('Полных минут занятия'),
    steps: F.int('Шагов, отмеченных студентом в занятии'),
  }),
  v.description('Итог закрытого занятия'),
);

/** Итог закрытого занятия для экранов учёбы. */
export type ProgramSessionSummaryData = v.InferOutput<
  typeof ProgramSessionSummary
>;

/**
 * Итог завершения устарел: его адрес не сходится с деревом прогресса — старая
 * ссылка или повторная запись. Такой итог не показывается.
 */
export const ProgramStaleResult = v.pipe(
  v.literal(true),
  v.description(
    'Итог завершения устарел: адрес не сходится с деревом прогресса',
  ),
);

/** Поля уровня программы, которые видит и по которым действует человек. */
export const ProgramLevelFields = {
  title: v.pipe(v.string(), v.description('Название текущего уровня')),
  place: ProgramPlace,
};

/** Поля строки ребёнка программы, общие у проектов и уроков. */
const childRow = {
  title: v.pipe(
    v.string(),
    v.description('Название элемента без служебного декора'),
  ),
  label: v.pipe(
    v.string(),
    v.description(
      'Готовая подпись кнопки перехода: номер и название, у студента — с прогрессом «(1/2)», всего до 44 знаков',
    ),
  ),
  meta: v.optional(
    v.pipe(
      v.string(),
      v.description(
        'Готовое дополнение строки со скобками и согласованием числа: «(3 урока)», «(5 шагов)»; у студента его нет — прогресс в подписи, нет — строка без дополнения',
      ),
    ),
  ),
  status: v.optional(
    v.pipe(
      ProgramNodeStatus,
      v.description('Статус у студента; у ментора и гостя статусов нет'),
    ),
  ),
  stopped: v.optional(ProgramStopped),
};

/** Строка проекта программы: адрес проекта и готовая подпись. */
export const ProgramProjectRow = v.pipe(
  v.object({ ...childRow, projectId: F.uuid('проекта строки программы') }),
  v.description('Проект модуля — строка списка и кнопка перехода'),
);

/** Строка урока программы: адрес урока и готовая подпись. */
export const ProgramLessonRow = v.pipe(
  v.object({ ...childRow, lessonId: F.uuid('урока строки программы') }),
  v.description('Урок проекта — строка списка и кнопка перехода'),
);

/** Строка шага урока: заголовок (если он есть), статус — строка списка, без кнопки. */
export const ProgramStepRow = v.pipe(
  v.object({
    stepId: F.uuid('шага строки программы'),
    title: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Заголовок шага без служебного декора; нет — заголовков не читали (гость), строка называет шаг своим номером',
        ),
      ),
    ),
    status: v.optional(
      v.pipe(
        ProgramNodeStatus,
        v.description('Статус шага у студента; у ментора и гостя нет'),
      ),
    ),
    stopped: v.optional(ProgramStopped),
  }),
  v.description('Шаг урока — строка списка, кнопки у неё нет'),
);

/** Доступный шаг урока — кнопка перехода на карточку шага. */
export const ProgramOpenStepRow = v.pipe(
  v.object({
    stepId: F.uuid('шага кнопки программы'),
    label: v.pipe(
      v.string(),
      v.description(
        'Готовая подпись кнопки перехода: номер и заголовок, до 44 знаков',
      ),
    ),
  }),
  v.description('Доступный шаг урока — кнопка перехода'),
);

/** Тело шага: текст, блок кода или файл. */
export const ProgramStepBody = v.variant('kind', [
  v.object({
    kind: v.pipe(v.literal('text'), v.description('Вид тела: текст')),
    text: v.pipe(
      v.string(),
      v.description(
        'Текст шага; разметку разбирает и обрезает по лимиту представление',
      ),
    ),
  }),
  v.object({
    kind: v.pipe(v.literal('code'), v.description('Вид тела: код')),
    code: v.pipe(
      v.string(),
      v.description('Код шага; обрезает по лимиту представление'),
    ),
    language: v.optional(
      v.pipe(
        v.string(),
        v.description('Язык подсветки кода; не задан — блок без метки'),
      ),
    ),
  }),
  v.object({
    kind: v.pipe(v.literal('file'), v.description('Вид тела: файл')),
    fileName: v.pipe(v.string(), v.description('Имя файла шага')),
  }),
]);

/**
 * Данные карточки шага — общие у шага программы (`programStep`, чтение) и шага
 * занятия (`studyStep`, прохождение): один загрузчик, одно представление.
 */
export const ProgramStepData = v.object({
  step: v.optional(
    v.pipe(
      v.object({
        crumbs: ProgramCrumbs,
        title: ProgramLevelFields.title,
        place: ProgramLevelFields.place,
        body: ProgramStepBody,
        status: v.optional(
          v.pipe(
            ProgramNodeStatus,
            v.description(
              'Статус шага у студента по дереву; у ментора и гостя его нет',
            ),
          ),
        ),
        stopped: v.optional(ProgramStopped),
        lessonProgress: v.optional(
          v.pipe(
            ProgramStepProgress,
            v.description(
              'Пройденные шаги урока из общего числа — у студента; у ментора и гостя полосы нет',
            ),
          ),
        ),
        completion: v.optional(
          v.pipe(
            v.object({
              studentId: F.uuid('записи студента'),
              sessionOpen: F.boolean('занятие идёт'),
              pauseLastDay: v.optional(
                v.pipe(
                  v.string(),
                  v.description(
                    'Последний день идущей паузы — ГГГГ-ММ-ДД дня школы: начатое занятие кончит паузу; не на паузе — нет',
                  ),
                ),
              ),
            }),
            v.description(
              'Запись студента и состояние занятия: что предложить на шаге — начать, продолжить или отметить; есть только на текущем шаге живой записи',
            ),
          ),
        ),
      }),
      v.description(
        'Шаг программы; нет — шага нет в снимке потока или он недоступен',
      ),
    ),
  ),
  currentStep: v.optional(
    v.pipe(
      ProgramCurrentStep,
      v.description(
        'Текущий шаг живой записи; нет — на карточке текущего шага, программа пройдена или аудитория не студент',
      ),
    ),
  ),
});
