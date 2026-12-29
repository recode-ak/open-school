import type { StreamPolisStep, TaskChange } from '@o-scl/domain/stream';

/** Перемена дел — шагами действия, у которого есть «начато». Не класс: у него только статический член (`noStaticOnlyClass`). */
export const TaskSteps = {
  of({ closing, opening }: TaskChange): readonly StreamPolisStep[] {
    return [
      ...closing.map((input) => ({
        ...{ name: 'closeAppTask' as const, input },
        task: true as const,
      })),
      ...opening.map((input) => ({
        ...{ name: 'openAppTask' as const, input },
        task: true as const,
      })),
    ];
  },
};
