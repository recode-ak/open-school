/**
 * Собирает `program.ts` из `data/courses/*.json` (только чтение).
 * Запуск из этого каталога: `bun build-program.ts < /dev/null`, затем biome.
 */
import type {
  ModulePick,
  RawLesson,
  RawModule,
  RawProject,
  RawStep,
} from './build-program.types';
import type { Lesson, ModuleInfo, Project, Step } from './mock.types';

const COURSES = `${import.meta.dir}/../../../../../data/courses`;
const DRIVE_LINK = /(?:👉 )?\[[^\]]*\]\(https:\/\/drive\.google\.com[^)]*\)/g;

const PICKS: readonly ModulePick[] = [
  { key: 'syntax', title: 'Синтаксис', opened: [] },
  {
    key: 'core',
    title: 'Алгоритмика: ядро',
    opened: [
      { project: 1, lesson: 'Что такое Git и зачем он нужен' },
      { project: 3, lesson: 'Обработка ошибок: throw и try-catch' },
      { project: 3, lesson: 'TDD и функция len()' },
      { project: 3, lesson: 'Таблица символов: ASCII и Unicode' },
      { project: 3, lesson: 'Функция isEqual()' },
    ],
  },
];

/** Выдержка программы: короткие ключи вместо uuid, тексты — у открываемых уроков. */
class ProgramExcerpt {
  private readonly lessons: ReadonlyMap<string, RawLesson>;
  private readonly steps: ReadonlyMap<string, RawStep>;

  constructor(
    private readonly modules: readonly RawModule[],
    lessons: readonly RawLesson[],
    steps: readonly RawStep[],
  ) {
    this.lessons = new Map(lessons.map((it) => [it.uuid, it]));
    this.steps = new Map(steps.map((it) => [it.uuid, it]));
  }

  module(pick: ModulePick): ModuleInfo {
    const raw = ProgramExcerpt.required(
      this.modules.find((it) => it.title === pick.title),
      pick.title,
    );
    for (const { project, lesson } of pick.opened) {
      const ids = raw.projects[project - 1]?.lessonIds ?? [];
      if (!ids.some((id) => this.lessons.get(id)?.title === lesson)) {
        throw new Error(`Урока «${lesson}» нет в проекте ${project}`);
      }
    }
    return {
      id: pick.key,
      title: raw.title,
      description: raw.description,
      goal: raw.goal,
      // Опечатка в тексте курса; исправят там — замену убрать.
      result: raw.result
        .replace('синаксис', 'синтаксис')
        .replace('применять ее', 'применять его'),
      projects: raw.projects.map((it, i) => this.project(pick, it, i + 1)),
    };
  }

  private project(pick: ModulePick, raw: RawProject, number: number): Project {
    const id = `${pick.key}-p${number}`;
    return {
      id,
      title: raw.title,
      goal: raw.goal,
      result: raw.result,
      lessons: raw.lessonIds.map((uuid, i) => {
        const lesson = ProgramExcerpt.required(this.lessons.get(uuid), uuid);
        const opened = pick.opened.some(
          (it) => it.project === number && it.lesson === lesson.title,
        );
        return this.lesson(`${id}-l${i + 1}`, lesson, opened);
      }),
    };
  }

  private lesson(id: string, raw: RawLesson, opened: boolean): Lesson {
    return {
      id,
      title: raw.title,
      estimatedMinutes: raw.estimatedMinutes,
      steps: raw.stepIds.map((uuid, i): Step => {
        const step = ProgramExcerpt.required(this.steps.get(uuid), uuid);
        return {
          id: `${id}-s${i + 1}`,
          title: step.description,
          kind: step.kind,
          content: opened ? step.content.replace(DRIVE_LINK, 'видео') : null,
        };
      }),
    };
  }

  private static required<T>(value: T | undefined, what: string): T {
    if (value === undefined) throw new Error(`Нет в data/courses: ${what}`);
    return value;
  }
}

const excerpt = new ProgramExcerpt(
  await Bun.file(`${COURSES}/modules.json`).json(),
  await Bun.file(`${COURSES}/lessons.json`).json(),
  await Bun.file(`${COURSES}/steps.json`).json(),
);

const constants = PICKS.map(
  (pick) =>
    `export const ${pick.key}: ModuleInfo = ${JSON.stringify(excerpt.module(pick), null, 2)};`,
);

await Bun.write(
  `${import.meta.dir}/program.ts`,
  `// Собрано build-program.ts из data/courses. Руками не править.
import type { ModuleInfo } from './mock.types';

${constants.join('\n\n')}

export const modules: readonly ModuleInfo[] = [${PICKS.map((it) => it.key).join(', ')}];
`,
);
