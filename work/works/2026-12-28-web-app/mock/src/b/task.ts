/** О ком задача, где её решают и как назвать. */
import type { Task } from '../../data/mock.types.ts';
import { school } from '../shared/school.svelte.ts';

export type TaskAbout = {
  readonly personId: string;
  readonly name: string;
  readonly streamId: string;
  /** Карточка студента, где стоит решение. */
  readonly cardId: string;
  readonly title: string;
  readonly short: string;
};

const TITLES: Readonly<Record<Task['kind'], readonly [title: string, short: string]>> = {
  'outcome-due': ['Поставить итог', 'итог'],
  'student-idle': ['Давно без занятий', 'давно без занятий'],
  'return-request': ['Просится обратно', 'просится обратно'],
  'enrollment-request': ['Заявка в поток', 'заявка'],
  'study-stalled': ['Учёба стоит', 'учёба стоит'],
};

export const taskAbout = (task: Task): TaskAbout => {
  const source =
    'requestId' in task ? school.request(task.requestId) : school.record(task.recordId);
  const personId = source?.personId ?? '';
  const [title, short] = TITLES[task.kind];
  return {
    personId,
    name: school.person(personId)?.name ?? '',
    streamId: source?.streamId ?? '',
    cardId: 'requestId' in task ? task.requestId : task.recordId,
    title,
    short,
  };
};
