import type {
  CampaignAuthorRole,
  StudentLeftBy,
  StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import { NOT_RECEIVED } from '@o-scl/ui';
import type { TextBuilder } from 'dmg-ui/chat-ui';
import type {
  AskPromptInput,
  CampaignProfile,
  ProfileRecipientRole,
} from './campaign-profiles.types';

/**
 * Профиль судьбы студента потока. Парные тексты «роль — исход» нейтральны по
 * тону; «завершил и прошёл» и «завершил и не прошёл» читаются одним текстом.
 * Уход — словами карточки задачи: записанному платформой («перестал учиться»,
 * `leftBy: 'stopped'`) — свои, ушедшему сам и окну без снимка — «покинул
 * учёбу». Имена — в именительном, без «(а)»: склонять имена и знать род бот
 * не умеет. Кто прочтёт отзыв, говорит экран.
 */
export class StreamFateProfile implements CampaignProfile {
  listHeader(text: TextBuilder, title: string): TextBuilder {
    return text.bold(`✍️ Отзывы — поток «${title}»`);
  }

  askHeader(text: TextBuilder, title: string | undefined): TextBuilder {
    const stream = title === undefined ? NOT_RECEIVED : `«${title}»`;
    return text.bold(`✍️ Отзыв — поток ${stream}`);
  }

  recipientLabel(
    role: ProfileRecipientRole,
    myRole: CampaignAuthorRole,
  ): string {
    if (role === 'mentor') return 'Ментор';
    return myRole === 'subject' ? 'Одногруппник' : 'Студент';
  }

  hubCardTitle(title: string): string {
    return `Поток «${title}»`;
  }

  hubSubjectLabel(no: number, title: string): string {
    return `${no}. Поток «${title}»`;
  }

  hubMentorLabel(no: number, subjectName: string | undefined): string {
    return `${no}. Отзыв: ${subjectName ?? 'студент'}`;
  }

  hubCardText(
    myRole: CampaignAuthorRole,
    subjectOutcome: StudentOutcome,
    subjectName: string | undefined,
    leftBy?: StudentLeftBy,
  ): string {
    if (myRole === 'mentor') {
      const ended = StreamFateProfile.mentorEnded(
        subjectOutcome,
        subjectName,
        leftBy,
      );
      return StreamFateProfile.completed(subjectOutcome)
        ? `${ended} Напиши подопечному, что получалось и над чем стоит поработать.`
        : `${ended} Поделись наблюдениями: что удавалось, что можно было сделать иначе.`;
    }
    const left = StreamFateProfile.subjectLeft(leftBy);
    switch (subjectOutcome) {
      case 'dropped':
        return `${left} в этом потоке. Напиши ментору, что помогало и что мешало: школа это учтёт, а тем, кто выбирает учёбу, отзыв подскажет, чего ждать.`;
      case 'never_started':
        return `${left} в этом потоке, ${StreamFateProfile.notStarted(leftBy)}. Расскажи ментору, что остановило: это поможет школе и тем, кто раздумывает начинать.`;
      default:
        return 'Учёба в этом потоке закончилась. Напиши ментору и тем, кто учился с тобой, что было полезно и что мешало.';
    }
  }

  askPrompt(text: TextBuilder, input: AskPromptInput): TextBuilder {
    const { myRole, recipientRole, name, subjectOutcome } = input;
    text.text('Предлагаем разделить отзыв на две части.').paragraph();
    if (recipientRole === 'student') {
      text
        .text('Сначала — ')
        // Заголовок части — по роли адресата, как «Отзыв для ментора:»: его
        // копируют без правки, а читатель видит отзыв уже под именем адресата.
        .code('Отзыв для студента:')
        // Имя — в именительном после двоеточия: склонять имена бот не умеет.
        .text(
          myRole === 'mentor'
            ? ` ${name} в учёбе — сильные стороны и чего удалось достичь за поток.`
            : ` ${name} в учёбе — профессиональные, командные и личностные качества. Не обязательно перечислять всё — пиши то, что считаешь важным, и правду.`,
        )
        .paragraph()
        .text('Затем с новой строки — ')
        .code(
          myRole === 'mentor'
            ? 'Рекомендация по развитию:'
            : 'Как с ним работать:',
        )
        .text(
          myRole === 'mentor'
            ? ' что стоит подтянуть и в каком направлении расти.'
            : ' короткую рекомендацию тем, кто будет учиться или работать рядом.',
        );
      return text;
    }
    switch (subjectOutcome) {
      case 'dropped':
        return text
          .text('Сначала — ')
          .code('Отзыв для ментора:')
          .text(
            ' почему учёба прервалась, что помогало, что мешало, какие пожелания школе и ментору.',
          )
          .paragraph()
          .text('Затем с новой строки — ')
          .code('Чего ждать от курса:')
          .text(' твою рекомендацию тем, кто выбирает эту учёбу.');
      case 'never_started':
        return text
          .text('Сначала — ')
          .code('Что остановило:')
          .text(' почему учёба так и не началась, что не совпало с ожиданиями.')
          .paragraph()
          .text('Затем с новой строки — ')
          .code('Моя рекомендация:')
          .text(' что стоит знать школе и тем, кто выбирает эту учёбу.');
      default:
        return text
          .text('Сначала — ')
          .code('Отзыв для ментора:')
          .text(' что помогало учиться, что мешало, чего не хватило.')
          .paragraph()
          .text('Затем с новой строки — ')
          .code('Моя рекомендация студентам:')
          .text(' кому и почему подойдёт этот ментор.');
    }
  }

  /**
   * Чем кончилась учёба подопечного — ментору: имя в именительном (нет имени —
   * «учёба подопечного»), уход — словами карточки задачи («покинул учёбу»,
   * «перестал учиться»).
   */
  private static mentorEnded(
    outcome: StudentOutcome,
    name: string | undefined,
    leftBy: StudentLeftBy | undefined,
  ): string {
    const ended =
      name === undefined
        ? 'Учёба подопечного закончилась'
        : `${name} — учёба закончилась`;
    if (StreamFateProfile.completed(outcome)) return `${ended}.`;
    const left =
      leftBy === 'stopped'
        ? 'студент перестал учиться'
        : 'студент покинул учёбу';
    return `${ended}: ${left}.`;
  }

  /**
   * Не начинал заниматься: записанному платформой — «так и не начав»
   * («перестал учиться» без начала), ушедшему сам — «не начав».
   */
  private static notStarted(leftBy: StudentLeftBy | undefined): string {
    return leftBy === 'stopped'
      ? 'так и не начав заниматься'
      : 'не начав заниматься';
  }

  /** Уход студента — его словами карточки задачи. */
  private static subjectLeft(leftBy: StudentLeftBy | undefined): string {
    return leftBy === 'stopped' ? 'Ты перестал учиться' : 'Ты покинул учёбу';
  }

  /** Студент завершил поток: прошёл или нет — тексты не различают. */
  private static completed(outcome: StudentOutcome): boolean {
    return outcome === 'completed_passed' || outcome === 'completed_not_passed';
  }
}
