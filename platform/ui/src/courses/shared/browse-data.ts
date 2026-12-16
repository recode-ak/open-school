import * as v from 'valibot';

/** Идентификатор элемента каталога в адресе и в поле входа действия. */
export const BrowseItemId = (description: string) =>
  v.pipe(v.string(), v.uuid(), v.description(description));

/** Номер этапа в программе курса — с нуля, как в адресе этапа. */
export const StageNumber = v.pipe(
  v.number('Номер этапа — число'),
  v.integer('Номер этапа — целое число'),
  v.minValue(0, 'Этапы считаются с нуля'),
  v.description('Номер этапа в программе курса, с нуля'),
);

/** Предок текущего уровня в крошках: уровень и название, без номера. */
export const Crumb = v.object({
  level: v.pipe(
    v.picklist(['course', 'stage', 'module', 'project'], 'Уровень предка'),
    v.description('Уровень предка: курс, этап, модуль или проект'),
  ),
  title: v.pipe(v.string(), v.description('Название предка')),
});

/** Предок в крошках: уровень и название. */
export type CrumbData = v.InferOutput<typeof Crumb>;

/**
 * Крошки: предки текущего уровня от курса к ближайшему. Текущий уровень
 * крошкой не идёт — у него своё название и позиция.
 */
export const Crumbs = v.pipe(
  v.array(Crumb),
  v.description('Предки текущего уровня, от курса к ближайшему'),
);

/** Позиция уровня в списке родителя: номер с нуля и сколько всего. */
export const ItemPosition = v.object({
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
});

/** Позиция в списке родителя: номер с нуля и сколько всего. */
export type PositionData = v.InferOutput<typeof ItemPosition>;

/**
 * Соседи по списку родителя — адрес листания на тот же экран. У края
 * списка соседа нет: действие «Пред.» или «След.» скрыто. У этапа соседей
 * нет — этап адресуется номером, его соседи берутся из позиции.
 */
export const NeighborIds = {
  prevId: v.optional(
    v.pipe(
      v.string(),
      v.uuid(),
      v.description('Предыдущий элемент списка родителя; нет — уровень первый'),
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
};

/** Поля места уровня в списке родителя: позиция и соседи — общие у листания. */
export const PlaceFields = { position: ItemPosition, ...NeighborIds };

/** Место уровня в списке родителя — то, что даёт листание. */
export const ItemPlace = v.object(PlaceFields);

/** Позиция и соседи уровня в списке родителя. */
export type PlaceData = v.InferOutput<typeof ItemPlace>;

/** Поля строки ребёнка, общие у всех уровней. */
const childRow = {
  title: v.pipe(v.string(), v.description('Название элемента')),
  label: v.pipe(
    v.string(),
    v.description(
      'Готовая подпись кнопки перехода: номер и название, до 44 знаков',
    ),
  ),
  childCount: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.description('Сколько детей у элемента: модулей, проектов, уроков'),
  ),
  number: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.description(
      'Номер строки, с 1: один и тот же в подписи кнопки и в тексте списка',
    ),
  ),
};

/** Строка этапа: номер этапа — адрес перехода на его карточку. */
export const StageRow = v.object({ ...childRow, stage: StageNumber });

/** Этап курса: название, число модулей и номер этапа. */
export type StageRowData = v.InferOutput<typeof StageRow>;

/**
 * Строка модуля: детей считают по проектам. Номер — место в программе
 * области: у скрытого модуля строки нет, его номер пропущен, а следующий
 * модуль сохраняет своё место.
 */
export const ModuleRow = v.object({
  ...childRow,
  number: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.description(
      'Номер модуля в программе области, с 1: у скрытого модуля строки нет, номер пропущен',
    ),
  ),
  moduleId: BrowseItemId('Модуль'),
});

/** Модуль уровня: название, число проектов и номер в программе. */
export type ModuleRowData = v.InferOutput<typeof ModuleRow>;

/** Строка проекта: детей считают по урокам. */
export const ProjectRow = v.object({
  ...childRow,
  projectId: BrowseItemId('Проект'),
});

/** Проект модуля: название и число уроков. */
export type ProjectRowData = v.InferOutput<typeof ProjectRow>;

/** Строка урока: детей считают по шагам. */
export const LessonRow = v.object({
  ...childRow,
  lessonId: BrowseItemId('Урок'),
});

/** Урок проекта: название и число шагов. */
export type LessonRowData = v.InferOutput<typeof LessonRow>;

/** Строка шага урока: заголовок и статус — для значка 🚧 или 🗄. */
export const StepRow = v.object({
  title: v.pipe(v.string(), v.description('Заголовок шага')),
  status: v.pipe(
    v.picklist(['draft', 'published', 'archived'], 'Статус шага'),
    v.description('Статус шага: черновик 🚧, опубликован, в архиве 🗄'),
  ),
});

/** Шаг урока: заголовок и статус для значка. */
export type StepRowData = v.InferOutput<typeof StepRow>;

/** Крошки и название текущего уровня — общие поля карточек. */
export const CardFields = {
  crumbs: Crumbs,
  title: v.pipe(v.string(), v.description('Название текущего уровня')),
};
