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
import { READERS_MANY, READERS_WITH_MENTEE } from './review-texts';

/**
 * Профиль судьбы студента потока. Парные тексты «роль — исход» нейтральны по
 * тону; «завершил и прошёл» и «завершил и не прошёл» читаются одним текстом.
 * Уход — словами карточки задачи: записанному платформой («перестал учиться»,
 * `leftBy: 'stopped'`) — свои, ушедшему сам и окну без снимка — «покинул
 * учёбу». Имена — в именительном, без «(а)»: склонять имена и знать род бот
 * не умеет. Окно говорит, кто прочтёт отзыв.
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

  listIntro(
    text: TextBuilder,
    myRole: CampaignAuthorRole,
    subjectOutcome: StudentOutcome,
    subjectName: string | undefined,
    leftBy?: StudentLeftBy,
  ): TextBuilder {
    if (myRole === 'mentor') {
      const ended = StreamFateProfile.mentorEnded(
        subjectOutcome,
        subjectName,
        leftBy,
      );
      if (StreamFateProfile.completed(subjectOutcome)) {
        text
          .text(
            `${ended} Напиши подопечному, что получалось в учёбе и над чем стоит поработать.`,
          )
          .paragraph()
          .text(
            'Отзыв останется в профиле подопечного: следующим менторам он подскажет, с чем тот справляется.',
          );
      } else {
        text
          .text(
            `${ended} Поделись наблюдениями: что удавалось, что можно было сделать иначе.`,
          )
          .paragraph()
          .text(
            'Школе это поможет лучше поддерживать студентов, а подопечному — вернуться, когда будет готов.',
          );
      }
      return text.paragraph().text(`👁 ${READERS_WITH_MENTEE}`);
    }
    const left = StreamFateProfile.subjectLeft(leftBy);
    switch (subjectOutcome) {
      case 'dropped':
        text.text(
          `${left} в этом потоке. Ментору и школе будет полезно понять, что помогало, а что мешало. Честный отзыв — лучший вклад в школу: тем, кто только выбирает учёбу, он подскажет, чего ждать.`,
        );
        break;
      case 'never_started':
        text.text(
          `${left} в этом потоке, ${StreamFateProfile.notStarted(leftBy)}. Расскажи, что тебя остановило: школа это учтёт и уберёт барьеры, а тем, кто раздумывает начинать, твой отзыв поможет решить с открытыми глазами.`,
        );
        break;
      default:
        text
          .text(
            'Учёба в этом потоке закончилась. Расскажи о совместной учёбе: что запомнилось, что было полезно, что можно улучшить. Пиши кому хочешь и сколько хочешь.',
          )
          .paragraph()
          .text(
            'Отзыв одногруппникам поможет увидеть, что у них хорошо получается, а что стоит подтянуть. Если кто-то помог, с кем-то было приятно сотрудничать — или наоборот, опыт был неприятным, — всё это полезно и им, и тем, кто будет с ними работать.',
          )
          .paragraph()
          .text(
            'Отзыв ментору поможет понять, что у него получается, а что нет. А тем, кто выбирает ментора, — понять, подходит ли он им.',
          );
    }
    return text.paragraph().text(`👁 ${READERS_MANY}`);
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
