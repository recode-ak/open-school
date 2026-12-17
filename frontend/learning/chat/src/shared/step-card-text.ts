import { ProgressBar } from '@o-scl/fe-app';
import type { ProgramStepScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { TextBuilder } from 'dmg-ui/chat-ui';
import { PauseLines } from './pause-lines';
import { ProgramCrumbs } from './program-crumbs';
import { SessionTexts } from './session-texts';
import { StepBody } from './step-body';
import { StepStatus } from './step-status';

/** Карточка шага из данных — общая у шага программы и шага занятия. */
type Card = NonNullable<DataOf<typeof ProgramStepScreenDef>['step']>;

/** Корень крошек шага занятия: здесь проходят учёбу, а не читают программу. */
const SESSION_ROOT = '🎓 Занятие';

/**
 * Текст карточки шага в беседе — общий у шага программы и шага занятия:
 * крошки до урока, шаг с местом в уроке и тело — текст с разметкой, блок кода
 * или «📎 имя файла». Студенту абзацем после крошек — статус шага и полоса
 * урока; у ментора и гостя их нет. Шаг программы — только материал; шаг
 * занятия — свой корень крошек «🎓 Занятие» и строка «занятие не начато»
 * (пока занятия нет; на паузе — что начатое занятие её кончит). Над карточкой может стоять строка о занятии, закрытом в
 * другом потоке. Тело обрезается по лимиту канала с пометкой (CH-01).
 */
export class StepCardText {
  private constructor(
    private readonly step: Card,
    private readonly inSession: boolean,
    private readonly closedTitle?: string,
  ) {}

  /** Шаг программы — чтение материала, о занятии ни слова. */
  static program(step: Card): StepCardText {
    return new StepCardText(step, false);
  }

  /**
   * Шаг занятия — прохождение: корень «🎓 Занятие», состояние занятия.
   * `closedTitle` — название потока, где занятие закрыто началом или возвратом этого занятия: строка над карточкой.
   */
  static session(step: Card, closedTitle?: string): StepCardText {
    return new StepCardText(step, true, closedTitle);
  }

  /** Строит текст карточки. */
  build(): ReturnType<TextBuilder['build']> {
    const step = this.step;
    const head = new TextBuilder();
    if (this.closedTitle !== undefined) {
      head
        .text(`⏹ Занятие в потоке «${this.closedTitle}» завершено.`)
        .paragraph();
    }
    const text = ProgramCrumbs.of(
      { level: 'step', title: step.title, position: step.place.position },
      step.crumbs,
      this.inSession ? SESSION_ROOT : undefined,
    ).write(head);
    if (step.status !== undefined) {
      text
        .paragraph()
        .bold('Статус:')
        .text(` ${StepStatus.of(step.status, step.stopped).text}`);
    }
    if (step.lessonProgress !== undefined) {
      text
        .line()
        .bold('📊 Прогресс урока:')
        .text(
          ` ${ProgressBar.of(step.lessonProgress.completed, step.lessonProgress.total).text}`,
        );
    }
    const completion = step.completion;
    if (this.inSession && completion !== undefined && !completion.sessionOpen) {
      text
        .paragraph()
        .text(
          completion.pauseLastDay === undefined
            ? SessionTexts.noSessionOnStep
            : PauseLines.stepPaused(completion.pauseLastDay),
        );
    }
    const body = StepBody.of(step.body);
    if (!body.empty) body.write(text.paragraph());
    return text.build();
  }
}
