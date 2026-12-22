import type { WorldDefinition } from './types';

export interface DevPersona {
  /** Ключ команды: /persona andrey */
  key: string;
  /** Имя в фикстурном мире */
  name: string;
  /** Роль в мире — в списке `/persona` и приветствии; без перевода строки, скобки парные */
  role: string;
  /** Фикстурный telegramId */
  telegramId: number;
}

/**
 * Извлекает список dev-персон из определения мира.
 * Порядок: dev (ментор) первым, затем ментор №2, организатор и администратор,
 * затем студенты.
 */
export function extractDevPersonasFromWorld(
  def: WorldDefinition,
): DevPersona[] {
  const persons = def.persons ?? [];
  const result: DevPersona[] = [];

  // 1. Dev (основной ментор)
  const devPerson = persons.find((p) => p.key === 'dev');
  if (devPerson) {
    result.push({
      key: 'dev',
      name: devPerson.name,
      role: 'ментор Потока 2 и автор курсов',
      telegramId: devPerson.telegramId,
    });
  }

  // 2. Ментор №2 (mentor2)
  const mentor2Person = persons.find((p) => p.key === 'mentor2');
  if (mentor2Person) {
    result.push({
      key: 'mentor2',
      name: mentor2Person.name,
      role: 'ментор Потока 1 (выпускной поток)',
      telegramId: mentor2Person.telegramId,
    });
  }

  // 3. Организатор школы и администратор — роли ручной проверки группы
  // студентов (заявки, пересмотр) и видимости кодового слова
  const staff = [
    { key: 'school-organizer', role: 'организатор школы (решения по группе)' },
    { key: 'admin', role: 'администратор платформы' },
  ];
  for (const { key, role } of staff) {
    const person = persons.find((p) => p.key === key);
    if (person) {
      result.push({
        key,
        name: person.name,
        role,
        telegramId: person.telegramId,
      });
    }
  }

  // 4. Студенты (Андрей, Марина, Олег и выпускники)
  for (const p of persons) {
    if (result.some((r) => r.key === p.key)) continue;
    // Проверяем, является ли персона студентом
    const studentEntry = def.students?.find((s) => s.personKey === p.key);
    if (!studentEntry) continue;

    const stream = def.streams?.find((s) => s.key === studentEntry.streamKey);
    const streamTitle = stream?.title ?? 'потока';
    const statusText = studentEntry.status ? ` (${studentEntry.status})` : '';

    result.push({
      key: p.key,
      name: p.name,
      role: `студент ${streamTitle}${statusText}`,
      telegramId: p.telegramId,
    });
  }

  // 5. Гости и кандидаты (любопытный посетитель, подписчик)
  for (const p of persons) {
    if (result.some((r) => r.key === p.key)) continue;
    if (p.key === 'guest') {
      result.push({
        key: 'guest',
        name: p.name,
        role: 'любопытный гость (ещё не зарегистрирован в потоках)',
        telegramId: p.telegramId,
      });
    } else if (p.key === 'candidate') {
      result.push({
        key: 'candidate',
        name: p.name,
        role: 'кандидат (подписчик, воронка onboarding)',
        telegramId: p.telegramId,
      });
    }
  }

  return result;
}
