// Собрано build-program.ts из data/courses. Руками не править.
import type { ModuleInfo } from './mock.types';

export const syntax: ModuleInfo = {
  id: 'syntax',
  title: 'Синтаксис',
  description:
    'Изучаем синтаксис языка JavaScript с нуля. Научишься писать первые программы, работать с данными и управлять логикой кода.',
  goal: 'Освоить базовый синтаксис JavaScript и начать писать свои первые программы',
  result:
    'Ты будешь знать основной синтаксис языка js, уметь применять его. Понимать как компьютер выполняет код. Напишешь свои первые несложные программы.',
  projects: [
    {
      id: 'syntax-p1',
      title: 'Расчёт зарплаты: ИПН и пенсионные отчисления',
      goal: 'Написать программу для Node.js (Bun), которая принимает имя сотрудника и начисленную зарплату, рассчитывает ИПН и обязательные пенсионные взносы',
      result:
        'Рабочая программа, которая выполняет расчёты с использованием условий и выводит наглядный результат: что удержано и сколько получено на руки',
      lessons: [
        {
          id: 'syntax-p1-l1',
          title: 'Введение в программирование',
          estimatedMinutes: 11,
          steps: [
            {
              id: 'syntax-p1-l1-s1',
              title: 'Видео: Введение в программирование',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l1-s2',
              title:
                'Совместно с ментором: Введение в программирование через первый код',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l1-s3',
              title: 'Самостоятельно: что выведет код?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l1-s4',
              title: 'Самостоятельно: твой первый скрипт',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l1-s5',
              title: 'Самостоятельно: что будет при ошибке?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l1-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l2',
          title: 'Редактор кода',
          estimatedMinutes: 35,
          steps: [
            {
              id: 'syntax-p1-l2-s1',
              title: 'Что такое редактор кода',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l2-s2',
              title: 'Выбери редактор: VS Code или Zed',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l2-s3',
              title: 'Установи редактор',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l2-s4',
              title: 'Как работать в редакторе: самое нужное',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l2-s5',
              title: 'Создай папку для проектов',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l2-s6',
              title: 'Создай первый файл',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l2-s7',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l3',
          title: 'Bun — запускаем первый код',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'syntax-p1-l3-s1',
              title: 'Что такое Bun',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l3-s2',
              title: 'Установи Bun',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l3-s3',
              title: 'Запусти свою первую программу',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l3-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l4',
          title: 'Переменные',
          estimatedMinutes: 13,
          steps: [
            {
              id: 'syntax-p1-l4-s1',
              title: 'Видео: Переменные',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l4-s2',
              title: 'Самостоятельно: let vs const',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l4-s3',
              title: 'Самостоятельно: необъявленная переменная',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l4-s4',
              title: 'Самостоятельно: undefined vs ошибка',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l4-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l5',
          title: 'Математические операторы',
          estimatedMinutes: 14,
          steps: [
            {
              id: 'syntax-p1-l5-s1',
              title: 'Видео: Математические операторы',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l5-s2',
              title: 'Самостоятельно: что выведут операции?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l5-s3',
              title: 'Самостоятельно: сокращённый синтаксис',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l5-s4',
              title: 'Самостоятельно: префиксный vs постфиксный',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l5-s5',
              title: 'Самостоятельно: математика с переменными',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l5-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l6',
          title: 'Типы данных',
          estimatedMinutes: 19,
          steps: [
            {
              id: 'syntax-p1-l6-s1',
              title: 'Видео: Типы данных',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l6-s2',
              title: 'Самостоятельно: что вернёт typeof?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l6-s3',
              title: 'Самостоятельно: строка + число',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l6-s4',
              title: 'Самостоятельно: интерполяция строк',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l6-s5',
              title: 'Самостоятельно: типы через интерполяцию',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l6-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l7',
          title: 'Типы данных, исключения и особые случаи',
          estimatedMinutes: 11,
          steps: [
            {
              id: 'syntax-p1-l7-s1',
              title: 'Видео: Типы данных, исключения и особые случаи',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l7-s2',
              title: 'Самостоятельно: конкатенация vs сложение',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l7-s3',
              title: 'Самостоятельно: арифметика со строками',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l7-s4',
              title: 'Самостоятельно: TypeError - остановка потока',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l7-s5',
              title: 'Самостоятельно: метод строки и TypeError',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l7-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l8',
          title: 'Операторы равенства, сравнения и отрицания',
          estimatedMinutes: 9,
          steps: [
            {
              id: 'syntax-p1-l8-s1',
              title: 'Видео: Операторы равенства, сравнения и отрицания',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l8-s2',
              title: 'Самостоятельно: строгое vs нестрогое',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l8-s3',
              title: 'Самостоятельно: операторы сравнения',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l8-s4',
              title: 'Самостоятельно: отрицание',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l8-s5',
              title: 'Самостоятельно: проверяем возраст',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l8-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l9',
          title: 'Логические операторы',
          estimatedMinutes: 17,
          steps: [
            {
              id: 'syntax-p1-l9-s1',
              title: 'Видео: Логические операторы',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l9-s2',
              title: 'Самостоятельно: таблицы истинности',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l9-s3',
              title: 'Самостоятельно: проверка диапазона',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l9-s4',
              title: 'Самостоятельно: можно ли гулять?',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l9-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l10',
          title: 'Ветвление',
          estimatedMinutes: 21,
          steps: [
            {
              id: 'syntax-p1-l10-s1',
              title: 'Видео: Ветвление',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l10-s2',
              title: 'Самостоятельно: if - предскажи результат',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l10-s3',
              title: 'Самостоятельно: else - положительное или отрицательное',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l10-s4',
              title: 'Самостоятельно: своя проверка',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l10-s5',
              title: 'Самостоятельно: оценка в букву',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l10-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l11',
          title: 'Тернарный оператор',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'syntax-p1-l11-s1',
              title: 'Видео: Тернарный оператор',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l11-s2',
              title: 'Самостоятельно: if-else цепочка → тернарный',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l11-s3',
              title: 'Самостоятельно: последовательные if vs цепочка',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l11-s4',
              title: 'Самостоятельно: тернарник с prompt',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l11-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l12',
          title: 'Явное приведение типов',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p1-l12-s1',
              title: 'Видео: Явное приведение типов',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l12-s2',
              title: 'Самостоятельно: строки → числа',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l12-s3',
              title: 'Самостоятельно: всё → boolean',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l12-s4',
              title: 'Самостоятельно: 10% от числа',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l12-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l13',
          title: 'Неявное преобразование типов',
          estimatedMinutes: 8,
          steps: [
            {
              id: 'syntax-p1-l13-s1',
              title: 'Видео: Неявное преобразование типов',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l13-s2',
              title: 'Самостоятельно: неявное приведение в математике',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l13-s3',
              title: 'Самостоятельно: truthy/falsy в условиях',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p1-l13-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p1-l14',
          title: 'Практика: расчёт зарплаты одному сотруднику',
          estimatedMinutes: 100,
          steps: [
            {
              id: 'syntax-p1-l14-s1',
              title: 'Проект: Расчёт зарплаты — постановка задачи',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p1-l14-s2',
              title: 'Проект: Расчёт зарплаты — проверь на тестах',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'syntax-p2',
      title: 'Расчёт зарплаты: групповая обработка',
      goal: 'Доработать программу: добавить ввод нескольких сотрудников в цикле с подсчётом итогов',
      result:
        'Программа, которая обрабатывает список сотрудников, выводит расчёты по каждому и суммирует общие удержания и выплаты',
      lessons: [
        {
          id: 'syntax-p2-l1',
          title: 'Секреты логических операторов и нулевое слияние',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'syntax-p2-l1-s1',
              title: 'Видео: Секреты логических операторов и нулевое слияние',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l1-s2',
              title: 'Самостоятельно: что вернут || и &&?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l1-s3',
              title: 'Самостоятельно: ?? и || — в чём разница?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l1-s4',
              title: 'Самостоятельно: значения по умолчанию для отдела',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l1-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l2',
          title: 'Приоритеты выполнения операторов',
          estimatedMinutes: 17,
          steps: [
            {
              id: 'syntax-p2-l2-s1',
              title: 'Видео: Приоритеты выполнения операторов',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l2-s2',
              title: 'Самостоятельно: предскажи порядок операций',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l2-s3',
              title: 'Самостоятельно: ассоциативность и подводные камни',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l2-s4',
              title: 'Самостоятельно: исправь ошибку приоритетов в расчёте',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l2-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l3',
          title: 'Циклы: концепция и основы for',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p2-l3-s1',
              title: 'Видео: Циклы — концепция и основы for',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l3-s2',
              title: 'Самостоятельно: предскажи работу for',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l3-s3',
              title: 'Теория: управление циклом — break и continue',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l3-s4',
              title: 'Самостоятельно: предскажи — break и continue',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l3-s5',
              title: 'Самостоятельно: напечатай список отдела через цикл',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l3-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l4',
          title: 'Циклы: for для перебора строк',
          estimatedMinutes: 11,
          steps: [
            {
              id: 'syntax-p2-l4-s1',
              title: 'Видео: Циклы — for для перебора строк',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l4-s2',
              title: 'Самостоятельно: перебор строки по символам',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l4-s3',
              title: 'Самостоятельно: for с шагом по строке',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l4-s4',
              title: 'Самостоятельно: форматирование ФИО',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l4-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l5',
          title: 'Циклы: while и do-while',
          estimatedMinutes: 11,
          steps: [
            {
              id: 'syntax-p2-l5-s1',
              title: 'Видео: Циклы — while и do-while',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l5-s2',
              title: 'Самостоятельно: while vs do-while',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l5-s3',
              title: 'Самостоятельно: бесконечный цикл и break',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l5-s4',
              title: 'Самостоятельно: поиск сотрудника с окладом > порога',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l5-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l6',
          title: 'Структура данных: Array (массив)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p2-l6-s1',
              title: 'Чтение: Array',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l6-s2',
              title: 'Самостоятельно: методы массива',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l6-s3',
              title: 'Самостоятельно: граничные случаи массивов',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l6-s4',
              title: 'Самостоятельно: список отдела маркетинга',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l6-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l7',
          title: 'Структура данных: Object (объект)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p2-l7-s1',
              title: 'Чтение: Object',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l7-s2',
              title: 'Самостоятельно: доступ к свойствам объекта',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l7-s3',
              title: 'Самостоятельно: Object.keys, values, for...in',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l7-s4',
              title: 'Самостоятельно: оклады отдела как объект',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l7-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l8',
          title: 'Структура данных: Map и Set',
          estimatedMinutes: 30,
          steps: [
            {
              id: 'syntax-p2-l8-s1',
              title: 'Чтение: Map и Set',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l8-s2',
              title: 'Самостоятельно: Set — уникальные значения',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l8-s3',
              title: 'Самостоятельно: Map — ключи любого типа',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l8-s4',
              title: 'Самостоятельно: используем Map и Set для отдела',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l8-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l9',
          title: 'Операторы in, for…in, for…of',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p2-l9-s1',
              title: 'Чтение: for…in и for…of',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l9-s2',
              title: 'Самостоятельно: for…in для объекта',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l9-s3',
              title: 'Самостоятельно: for…of для массива',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l9-s4',
              title: 'Самостоятельно: разбор данных отдела (for…in + for…of)',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p2-l9-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p2-l10',
          title: 'Практика: групповая обработка зарплаты',
          estimatedMinutes: 100,
          steps: [
            {
              id: 'syntax-p2-l10-s1',
              title: 'Проект: расчёт зарплаты по отделу — постановка задачи',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l10-s2',
              title: 'Самостоятельно: Этап 1: данные и проверка структуры',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l10-s3',
              title: 'Самостоятельно: Этап 2: расчёт для каждого сотрудника',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l10-s4',
              title: 'Самостоятельно: Этап 3: итоги по отделу',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p2-l10-s5',
              title: 'Проект: проверь на тестах',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'syntax-p3',
      title: 'Функции для расчёта зарплаты',
      goal: 'Написать функции calcEmployee и calcDepartment для расчёта зарплаты отдела',
      result:
        'Набор функций, которые принимают данные сотрудников и возвращают расчёт',
      lessons: [
        {
          id: 'syntax-p3-l1',
          title: 'Функция: синтаксис, параметры и return',
          estimatedMinutes: 22,
          steps: [
            {
              id: 'syntax-p3-l1-s1',
              title: 'Видео: Функция — синтаксис, параметры и return',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l1-s2',
              title: 'Самостоятельно: что выведет функция?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l1-s3',
              title: 'Самостоятельно: напиши функцию умножения',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l1-s4',
              title: 'Самостоятельно: параметр по умолчанию',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l1-s5',
              title: 'Самостоятельно: функция formatPrice',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l1-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p3-l2',
          title: 'Функция: return, предикаты и методы реализации',
          estimatedMinutes: 22,
          steps: [
            {
              id: 'syntax-p3-l2-s1',
              title: 'Видео: Функция — return, предикаты и методы реализации',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l2-s2',
              title: 'Самостоятельно: что вернёт функция без return?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l2-s3',
              title: 'Самостоятельно: ранний return для валидации',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l2-s4',
              title: 'Самостоятельно: напиши предикат isEven',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l2-s5',
              title: 'Самостоятельно: напиши предикат isPositive',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l2-s6',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p3-l3',
          title: 'Функция: чёрный ящик, контракт, декомпозиция',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'syntax-p3-l3-s1',
              title: 'Видео: Функция — чёрный ящик, контракт, декомпозиция',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l3-s2',
              title: 'Самостоятельно: хорошее или плохое имя?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l3-s3',
              title: 'Самостоятельно: декомпозиция — три подзадачи',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l3-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p3-l4',
          title: 'Функции: тип, свойства и стили объявления',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'syntax-p3-l4-s1',
              title: 'Видео: Функции — тип, свойства и стили объявления',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l4-s2',
              title: 'Самостоятельно: typeof функции',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l4-s3',
              title: 'Самостоятельно: три стиля объявления',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l4-s4',
              title: 'Самостоятельно: что выведет стрелочная функция?',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l4-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p3-l5',
          title: 'Практика: расчёт зарплаты через функции',
          estimatedMinutes: 100,
          steps: [
            {
              id: 'syntax-p3-l5-s1',
              title: 'Постановка задачи и декомпозиция',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s2',
              title: 'Входные данные: бизнес-объекты отдела',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s3',
              title: 'Этап 1: calcAccrued (начислено за дни)',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s4',
              title: 'Этап 2: calcOpv (пенсионные отчисления)',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s5',
              title: 'Этап 3: calcIpn (подоходный налог)',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s6',
              title: 'Этап 4: calcEmployee (расчёт одного сотрудника)',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s7',
              title: 'Этап 5: calcDepartment (обработка всего отдела)',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s8',
              title:
                'Этап 6: formatMoney, renderToText и main (форматирование и запуск)',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l5-s9',
              title: 'Проверка на тестах',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p3-l6',
          title: 'Форматирование таблицы: выравнивание столбцов',
          estimatedMinutes: 60,
          steps: [
            {
              id: 'syntax-p3-l6-s1',
              title:
                'Постановка задачи и COLUMNS — мета-описание столбцов таблицы',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l6-s2',
              title:
                'Этап 1: padRight и padLeft — дополнение строк пробелами до фиксированной ширины',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l6-s3',
              title:
                'Этап 2: calcColumnWidths — динамический расчёт ширины каждого столбца',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l6-s4',
              title:
                'Этап 3: renderToText — сборка таблицы с динамическими ширинами',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l6-s5',
              title: 'Этап 4: main — точка входа, связывающая расчёт и рендер',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p3-l6-s6',
              title: 'Проверка: тесты на других данных — таблица не ломается',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'syntax-p4',
      title: 'TDD: пирамида, ёлка и reverseText',
      goal: 'Научиться писать тесты до реализации (TDD) для функций buildPyramid, drawTree и reverseText',
      result:
        'Рабочие функции buildPyramid, drawTree и reverseText, покрытые тестами',
      lessons: [
        {
          id: 'syntax-p4-l1',
          title: 'Область видимости и время жизни',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p4-l1-s1',
              title: 'Что такое область видимости и время жизни',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s2',
              title: 'Глобальная область видимости',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s3',
              title: 'Функциональная область видимости',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s4',
              title: 'Сборщик мусора',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s5',
              title: 'Блочная область видимости',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s6',
              title: 'Сравнение всех трёх видов',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s7',
              title: 'Задание: найди ошибки',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s8',
              title: 'Задание: расчёт зарплаты с правильным scope',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s9',
              title: 'Ключевые идеи',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l1-s10',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l2',
          title: 'Функции: аргументы, передача по значению и ссылке',
          estimatedMinutes: 14,
          steps: [
            {
              id: 'syntax-p4-l2-s1',
              title: 'Видео: Аргументы, передача по значению и ссылке',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l2-s2',
              title: 'Самостоятельно: что выведет код?',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l2-s3',
              title: 'Самостоятельно: напиши функцию updateSalary',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l2-s4',
              title: 'Самостоятельно: защита от мутации',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l2-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l3',
          title: 'Функции: продвинутые возможности',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p4-l3-s1',
              title: 'Видео: Продвинутые возможности функций',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l3-s2',
              title: 'Самостоятельно: создай счётчик с замыканием',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l3-s3',
              title: 'Самостоятельно: функция, возвращающая функцию',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l3-s4',
              title: 'Самостоятельно: выполни и объясни вложенные функции',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l3-s5',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l4',
          title: 'Callback-функции (колбэки)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p4-l4-s1',
              title: 'Что такое колбэк',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s2',
              title: 'Синхронные колбэки',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s3',
              title: 'Методы массивов: forEach и map',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s4',
              title: 'Методы массивов: filter и find',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s5',
              title: 'Метод reduce',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s6',
              title: 'Те же методы со стрелочными функциями',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s7',
              title: 'Цепочки методов на практике',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s8',
              title: 'Асинхронные колбэки',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s9',
              title: 'Callback Hell',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s10',
              title: 'Ключевые идеи',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l4-s11',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l5',
          title: 'Модули: import и export',
          estimatedMinutes: 45,
          steps: [
            {
              id: 'syntax-p4-l5-s1',
              title: 'Зачем нужны модули',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s2',
              title: 'Named export — экспорт нескольких сущностей',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s3',
              title: 'Named import — импорт по имени',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s4',
              title: 'Default export и import',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s5',
              title: 'Реэкспорт и barrel-файлы',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s6',
              title: 'Порядок загрузки модулей',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s7',
              title: 'Задание: создай модуль math и импортируй',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s8',
              title: 'Задание: default export и barrel-файл',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s9',
              title: 'Ключевые идеи',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l5-s10',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l6',
          title: 'Рекурсия',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'syntax-p4-l6-s1',
              title: 'Изучаем рекурсию',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l6-s2',
              title: 'Самостоятельно: сумма чисел от 1 до n',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l6-s3',
              title: 'Самостоятельно: рекурсивный обход объекта',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l6-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l7',
          title: 'Мастер-класс: рисуем пирамиду',
          estimatedMinutes: 45,
          steps: [
            {
              id: 'syntax-p4-l7-s1',
              title: 'Порядок работы на мастер-классе',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l8',
          title: 'Практика: рисуем ёлку в консоли',
          estimatedMinutes: 120,
          steps: [
            {
              id: 'syntax-p4-l8-s1',
              title: 'Постановка задачи: drawTree',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l8-s2',
              title: 'Создай заглушку и тесты с готовыми ожиданиями',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l8-s3',
              title: 'GREEN: реализуй drawTree по своим тестам',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l8-s4',
              title: 'Проверь по чеклисту и отрефактори',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'syntax-p4-l9',
          title: 'Практика: reverseText через TDD',
          estimatedMinutes: 40,
          steps: [
            {
              id: 'syntax-p4-l9-s1',
              title: 'Постановка задачи: reverseText через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'syntax-p4-l9-s2',
              title: 'TDD-цикл 1: тест на простой случай (RED)',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l9-s3',
              title: 'TDD-цикл 1: минимальная реализация (GREEN)',
              kind: 'code',
              content: null,
            },
            {
              id: 'syntax-p4-l9-s4',
              title: 'Второе решение: цикл',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
  ],
};

export const core: ModuleInfo = {
  id: 'core',
  title: 'Алгоритмика: ядро',
  description:
    'Изучаем алгоритмическое мышление через реализацию стандартного API. Git, TDD, сравнение строк, поиск подстрок, трансформация, массивы, сортировки и поиск, O-нотация, JSDoc.',
  goal: 'Изучить Git и GitHub, освоить TDD, реализовать ~60 функций-аналогов string/array API и алгоритмов (сортировки, поиск), прокачать алгоритмическое мышление',
  result:
    'Студент умеет работать с Git и GitHub, писать тесты до реализации (TDD), реализовывать алгоритмы обработки данных, сортировки и поиск, оценивать их сложность через O-нотацию, документировать функции через JSDoc',
  projects: [
    {
      id: 'core-p1',
      title: 'Git и GitHub: первый репозиторий и Pull Request',
      goal: 'Настроить окружение, освоить локальный Git, синхронизацию с GitHub, ветки и полный цикл Pull Request — на нейтральном контенте, без кода',
      result:
        'Репозиторий js-algorithms на GitHub; ветка docs/homework с файлом homework.md и README.md; созданный PR и сообщение в чате; ревьюеры получили работу',
      lessons: [
        {
          id: 'core-p1-l1',
          title: 'Что такое Git и зачем он нужен',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l1-s1',
              title: 'Карта проекта 1: что тебя ждёт',
              kind: 'text',
              content:
                'Перед тобой первый проект модуля «Алгоритмика». Здесь мы **сознательно не пишем код** — вместо этого настроим главный инструмент разработчика: Git и GitHub. Это фундамент, на котором будут стоять все следующие проекты.\n\n**Что будет в конце урока:** свой репозиторий `js-algorithms` на GitHub, файл `homework.md` в ветке и первый настоящий Pull Request, который проверят живые ревьюеры.\n\n**Что понадобится:** твой редактор и терминал. Начнём с теории.',
            },
            {
              id: 'core-p1-l1-s2',
              title: 'О ресурсе w3-school',
              kind: 'text',
              content:
                'В этом модуле для изучения Git мы будем использовать ресурс **W3Schools** — один из крупнейших образовательных сайтов для разработчиков. Вот что нужно о нём знать.\n\n**Что такое W3Schools**\n\nW3Schools — это учебный портал, существующий с 1998 года. На нём собраны уроки по всем основным технологиям веба: HTML, CSS, JavaScript, Python, SQL, Git, React и десяткам других. Каждый урок состоит из теории, живых примеров кода (можно редактировать и запускать прямо в браузере) и интерактивных упражнений.\n\n**Регистрация**\n\n1. Перейди на [w3schools.com](https://www.w3schools.com/) и нажми **Sign Up** в правом верхнем углу\n2. Заполни email и пароль (или войди через Google/GitHub)\n3. Подтверди email — на почту придёт письмо со ссылкой\n4. После входа в правом верхнем углу появится твой аватар — регистрация завершена\n\nРегистрация **обязательна**. Без неё ты не сможешь:\n- Отслеживать свой прогресс (пройденные уроки отмечаются зелёной галочкой)\n- Выполнять упражнения с автопроверкой\n- Получать сертификаты\n\n**Бесплатно vs PRO**\n\n| Возможность | Бесплатно | PRO |\n|------------|-----------|-----|\n| Читать уроки | ✅ | ✅ |\n| Живые примеры кода | ✅ | ✅ |\n| Отслеживание прогресса | ✅ | ✅ |\n| Интерактивные тесты (Quiz) | ❌ | ✅ |\n| Упражнения с автопроверкой | ❌ | ✅ |\n| Сертификаты | ❌ | ✅ |\n| Отсутствие рекламы | ❌ | ✅ |\n\nДля нашего модуля бесплатной версии **достаточно**. PRO имеет смысл, если ты хочешь выполнять из задания-экзамены и/или получить их сертификат для портфолио.\n\n**Язык уроков**\n\nВсе уроки на W3Schools — **на английском языке**. Это не баг, а фича:\n\n- Технический английский в IT — базовый навык. Вся документация, статьи, ответы на StackOverflow — на английском. Чем раньше ты начнёшь читать технические тексты в оригинале, тем быстрее привыкнешь\n- Если сложно — включи встроенный перевод браузера (правая кнопка → «Перевести на русский»), но **старайся запоминать термины в оригинале**: repository, commit, branch, stage\n- Все примеры кода в уроках на английском — это стандарт в программировании\n\n**Как устроен урок на W3Schools**\n\nКаждый урок имеет одинаковую структуру:\n1. **Теория** — текст с пояснениями и диаграммами\n2. **Try it Yourself** — зелёная кнопка, открывающая живой редактор кода. Меняй код и сразу видишь результат\n3. **Exercises** (только с PRO) — задания в конце урока для закрепления\n4. **Навигация** — кнопки Previous/Next внизу страницы для последовательного прохождения',
            },
            {
              id: 'core-p1-l1-s3',
              title: 'Что такое Git',
              kind: 'text',
              content:
                'Прочитай введение в Git на W3Schools. Обрати внимание на три вопроса (ответь на них себе после прочтения):\n\n1. Что такое **система контроля версий** и какую проблему она решает?\n2. Что такое **репозиторий**, **коммит** и **stage**?\n3. Что такое **ветка** и зачем она нужна?\n\nИзучи:\n- [Git Intro](https://www.w3schools.com/git/git_intro.asp) — что такое Git\n- [Git Install](https://www.w3schools.com/git/git_install.asp) — установка Git\n- [Git Config](https://www.w3schools.com/git/git_config.asp) — настройка имени и email\n\n**Термины:**\nсистема контроля версий — по англ. `Version Control System` (`VCS`): программа, которая хранит историю изменений и позволяет работать параллельно;\nрепозиторий — по англ. `repository`, сокращённо `repo`: папка проекта под наблюдением Git вместе со всей историей изменений;\nкоммит — по англ. `commit`: зафиксированное изменение, «снимок» файлов с пояснением что и зачем менялось;\nstage (индекс) — «полка» подготовки: что попало в stage, то войдёт в ближайший коммит;\nветка — по англ. `branch`: независимая линия разработки\n\nПосле прочтения установи Git (если ещё не установлен) и выполни базовую настройку:\n\n```\ngit config --global user.name "Твоё Имя"\ngit config --global user.email "твой.email@example.com"\n```\n\nПроверь:\n\n```\ngit config --global user.name\ngit config --global user.email\n```',
            },
            {
              id: 'core-p1-l1-s4',
              title: 'Контрольные вопросы: коммит, stage и ветки',
              kind: 'text',
              content:
                'Ответь на вопросы (устно или в конспекте):\n\n1. Что такое **коммит**? Чем он отличается от простого сохранения файла через Ctrl+S?\n2. Зачем нужен **stage** (индекс)? Почему нельзя просто коммитить все изменения разом, без подготовки?\n3. Ты работаешь над новой фичей, но она экспериментальная и может сломать проект. Как ветки помогают в этой ситуации?\n\nЕсли есть все еще сложности с пониманием этих терминов и в общем с git, то скопируй эти вопросы и задай их своему любимому ИИ ассистенту.',
            },
          ],
        },
        {
          id: 'core-p1-l2',
          title: 'Первый репозиторий',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l2-s1',
              title: 'Инициализация репозитория и git init',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l2-s2',
              title: 'Проверь имя основной ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l2-s3',
              title: 'Настройка .gitignore',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l2-s4',
              title: 'Контрольные вопросы по Git',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l3',
          title: 'Первый коммит',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l3-s1',
              title: 'Git Commit: создание коммитов',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l3-s2',
              title: 'Правила хорошего commit-сообщения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l3-s3',
              title: 'Сделай первый коммит',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l3-s4',
              title: 'История коммитов: git log',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l4',
          title: 'GitHub: аккаунт и SSH',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l4-s1',
              title: 'Знакомство с GitHub',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l4-s2',
              title: 'Регистрация и SSH',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l4-s3',
              title: 'Проверка соединения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l4-s4',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l5',
          title: 'Удалённый репозиторий и первый push',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l5-s1',
              title: 'Теория remote и push',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l5-s2',
              title: 'Создание репозитория и первый push',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l5-s3',
              title: 'Сверка истории коммитов',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l5-s4',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l6',
          title: 'Markdown за 10 минут',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l6-s1',
              title: 'Что такое markdown и где ты его встретишь',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l6-s2',
              title: 'Базовый синтаксис: попробуй сам',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l6-s3',
              title: 'ДЗ: официальная шпаргалка GitHub',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l7',
          title: 'Ветки в Git',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p1-l7-s1',
              title: 'Теория: что такое ветки и зачем они нужны',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l7-s2',
              title: 'Эксперимент в отдельной ветке',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l7-s3',
              title: 'Переключение: почувствуй «параллельность»',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l7-s4',
              title: 'Удаление экспериментальной ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l7-s5',
              title: 'Закрепление',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l8',
          title: 'homework.md в отдельной ветке',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l8-s1',
              title: 'Ветка под задачу: docs/homework',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l8-s2',
              title: 'Создай homework.md',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l8-s3',
              title: 'Создай README.md — визитку репозитория',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l8-s4',
              title: 'Закоммить homework.md и README.md',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l9',
          title: 'ДЗ: статья «Git для новичков» (часть 1)',
          estimatedMinutes: 30,
          steps: [
            {
              id: 'core-p1-l9-s1',
              title: 'Прочитай статью и законспектируй',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l10',
          title: 'Pull Request: теория',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p1-l10-s1',
              title: 'Теория Pull Request',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l10-s2',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l11',
          title: 'Пуш ветки и создание Pull Request',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p1-l11-s1',
              title: 'Финальная проверка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l11-s2',
              title: 'Пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l11-s3',
              title: 'Создание Pull Request',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l11-s4',
              title: 'Посмотри на PR глазами ревьюера',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l11-s5',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l11-s6',
              title: 'Ответь на вопросы',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p1-l12',
          title: 'Итоги проекта 1',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p1-l12-s1',
              title: 'Чек-лист: всё ли получилось',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l12-s2',
              title: 'GitHub Flow своими словами',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p1-l12-s3',
              title: 'Что дальше',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p2',
      title: 'Код-ревью: правила и первый полный цикл',
      goal: 'Понять культуру код-ревью, довести свой homework-PR до мержа и впервые отревьюить чужой',
      result:
        'Homework-PR смержен (2 апрува), локальный main обновлён, ветка удалена; студент оставил содержательное ревью на PR одногруппника',
      lessons: [
        {
          id: 'core-p2-l1',
          title: 'Как работает код-ревью',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p2-l1-s1',
              title: 'Зачем нужно ревью, если код и так работает',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l1-s2',
              title: 'Как работает код-ревью на GitHub',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l1-s3',
              title: 'Кто такие ревьюеры в нашем курсе',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p2-l2',
          title: 'Правила ревью',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p2-l2-s1',
              title: 'Тон комментариев: предложение vs критическое',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l2-s2',
              title: 'Итог ревью: Approve vs Request changes',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l2-s3',
              title: 'Памятка: что проверяем',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p2-l3',
          title: 'Практика: мини-ревью на образце',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p2-l3-s1',
              title: 'Практика: проведи мини-ревью',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l3-s2',
              title: 'Разбор мини-ревью',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p2-l4',
          title: 'Доработка по ревью',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p2-l4-s1',
              title: 'Процесс доработки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l4-s2',
              title: 'Практика: ответ на замечание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l4-s3',
              title: 'Запрос повторного ревью',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p2-l5',
          title: 'Пока ждёшь апрувы',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p2-l5-s1',
              title: 'Следи за чатом и уведомлениями',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l5-s2',
              title: 'Что делать, если ревьюер не отвечает',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p2-l6',
          title: 'Ревьюим чужой homework-PR',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p2-l6-s1',
              title: 'Найди PR для ревью',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l6-s2',
              title: 'Проведи ревью по памятке',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l6-s3',
              title: 'Заверши ревью и ответь на вопросы',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p2-l7',
          title: 'Финальный мерж homework-PR',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p2-l7-s1',
              title: 'Финальная проверка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l7-s2',
              title: 'Мерж через интерфейс GitHub',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l7-s3',
              title: 'Обновление локального main',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l7-s4',
              title: 'Очистка локальных веток',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l7-s5',
              title: 'Осмысление итогов',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p2-l8',
          title: 'ДЗ: статья «Git для новичков» (часть 2)',
          estimatedMinutes: 40,
          steps: [
            {
              id: 'core-p2-l8-s1',
              title: 'Прочитай статью и законспектируй',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p2-l8-s2',
              title: 'Пуш прямо в `main`',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p3',
      title: 'TDD и функции сравнения строк',
      goal: 'Освоить TDD и реализовать 7 функций посимвольного сравнения; git — подсказками, процесс уже знаком',
      result:
        'Ветка feat/string-comparison с осмысленной историей коммитов; PR создан, сообщение в чате; код готов к ревью',
      lessons: [
        {
          id: 'core-p3-l1',
          title: 'Проблема: какое API мы строим',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p3-l1-s1',
              title: 'Проблема: какое API мы строим',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l1-s2',
              title: 'Правила реализации функций',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l1-s3',
              title: 'Рабочий цикл проекта и создание ветки',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p3-l2',
          title: 'Обработка ошибок: throw и try-catch',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p3-l2-s1',
              title: 'Зачем нужна обработка ошибок',
              kind: 'text',
              content:
                "Представь: ты написал функцию, которая ожидает строку, а ей передали число.\n\n```javascript\nfunction greet(name) {\n  return 'Привет, ' + name + '!';\n}\n\nconsole.log(greet('Алия'));   // Привет, Алия!\nconsole.log(greet(42));       // Привет, 42! — работает, но бессмысленно\n```\n\nКод не падает, но результат неверный. В сложной программе такая ошибка может проявиться через 10 шагов — и ты потратишь часы на поиск причины.\n\n**Решение:** функция должна явно сообщать, что её вызвали неправильно. Для этого в JavaScript есть `throw`.\n\n**Термины:**\nисключение — по англ. `exception`: ошибка, которую функция «выбрасывает» при неправильном использовании;\n`throw` — оператор выброса исключения;\n`try-catch` — конструкция перехвата и обработки исключений;\nвалидация — проверка аргументов на корректность до основной работы функции",
            },
            {
              id: 'core-p3-l2-s2',
              title: 'Оператор throw и типы ошибок',
              kind: 'text',
              content:
                "Оператор `throw` выбрасывает ошибку и **немедленно** останавливает выполнение потока выполнения (на сленге: выкинуть исключение).\n\n```javascript\nfunction greet(name) {\n  if (typeof name !== 'string') {\n    throw new TypeError('Аргумент name должен быть строкой');\n  }\n  return 'Привет, ' + name + '!';\n}\n\nconsole.log(greet('Алия'));   // Привет, Алия!\nconsole.log(greet(42));       // TypeError: Аргумент name должен быть строкой\n```\n\nКлючевые моменты:\n- Код после `throw` **не выполнится**\n- Ошибка «всплывает» вверх, пока её кто-нибудь не поймает\n\n**Основные типы ошибок:**\n\n| Тип | Когда использовать |\n|-----|-------------------|\n| `TypeError` | Неправильный тип аргумента |\n| `RangeError` | Значение вне допустимого диапазона |\n| `Error` | Общая ошибка (универсальный вариант) |",
            },
            {
              id: 'core-p3-l2-s3',
              title: 'try-catch — перехват ошибок',
              kind: 'text',
              content:
                "`try-catch` позволяет **перехватить** ошибку и обработать её, не роняя всю программу:\n\n```javascript\ntry {\n  // Код, который может выбросить ошибку\n  console.log(greet(42));\n} catch (error) {\n  // Выполнится, только если в try произошла ошибка\n  console.log('Произошла ошибка:', error.message);\n}\nconsole.log('Программа продолжает работать!');\n```\n\nУ объекта ошибки есть полезные свойства:\n- `error.name` — тип ошибки (`'TypeError'`, `'RangeError'` и т.д.)\n- `error.message` — текст сообщения\n- `error.stack` — стек вызовов функции и методов\n- `error instanceof TypeError` — проверка конкретного типа ошибки",
            },
            {
              id: 'core-p3-l2-s4',
              title: 'Предскажи вывод: практика с throw и try-catch',
              kind: 'text',
              content:
                "Предскажи, что выведет этот код (запиши ответ, затем проверь в консоли):\n\n```javascript\nfunction divide(a, b) {\n  if (typeof a !== 'number' || typeof b !== 'number') {\n    throw new TypeError('Оба аргумента должны быть числами');\n  }\n  if (b === 0) {\n    throw new Error('Деление на ноль');\n  }\n  return a / b;\n}\n\ntry {\n  console.log(divide(10, 2));\n  console.log(divide(10, 0));\n  console.log(divide('10', 2));\n} catch (error) {\n  if (error instanceof TypeError) {\n    console.log('TypeError:', error.message);\n  } else {\n    console.log('Другая ошибка:', error.message);\n  }\n}\n\nconsole.log('Конец программы');\n```\n\nВопросы:\n1. В какой момент поток выполнения перейдет в блок `catch`?\n2. Выполнится ли `divide('10', 2)` после того, как `divide(10, 0)` выбросит ошибку?\n3. Выполнится ли `console.log('Конец программы')`?\n4. В какую ветку `if/else` попадёт ошибка из `divide(10, 0)`? А из `divide('10', 2)` если бы до неё дошло?",
            },
            {
              id: 'core-p3-l2-s5',
              title: 'Реализуй repeat() с проверкой аргументов',
              kind: 'text',
              content:
                "Напиши функцию `repeat(text, count)`, которая повторяет строку `text` указанное количество раз. Добавь проверки:\n\n- Если `text` не строка — `throw new TypeError('text должен быть строкой')`\n- Если `count` не число — `throw new TypeError('count должен быть числом')`\n- Если `count` меньше или равно 0 — `throw new RangeError('count должен быть числом больше 0')`\n\nПроверь работу через `try-catch` для случаев:\n- `repeat('JS', 3)` → `'JSJSJS'`\n- `repeat(123, 3)` → ловится `TypeError`\n- `repeat('JS', 'abc')` → ловится `TypeError`\n- `repeat('JS', 0)` → ловится `RangeError`",
            },
          ],
        },
        {
          id: 'core-p3-l3',
          title: 'TDD и функция len()',
          estimatedMinutes: 30,
          steps: [
            {
              id: 'core-p3-l3-s1',
              title: 'TDD',
              kind: 'text',
              content:
                '**TDD (Test-Driven Development)** — подход к разработке, при котором ты **сначала пишешь тест, а потом код**. Цикл состоит из трёх шагов:\n\n1. **RED** — написать тест, который падает (функции ещё нет или она не реализована)\n2. **GREEN** — написать минимальный код, чтобы тест прошёл\n3. **REFACTOR** — улучшить код, не ломая тесты\n\n**Почему TDD:**\n- Ты точно знаешь, что код делает то, что нужно\n- Ты не пишешь лишнего кода — только то, что покрыто тестами\n- При доработках тесты сразу покажут, если ты что-то сломал\n\nМы используем встроенный тестовый фреймворк Bun — `bun:test`:\n- `describe(название, () => { ... })` — группирует тесты\n- `test(название, () => { ... })` — отдельный тест\n- `expect(значение).toEqual(ожидание)` — проверка равенства\n- `expect(() => fn()).toThrow(ТипОшибки)` — проверка, что функция выбрасывает ошибку\n\n**Термины:**\nRED — «красный»: тест написан и падает;\nGREEN — «зелёный»: код написан, все тесты проходят;\nREFACTOR — улучшение кода без поломки тестов;\nзаглушка — по англ. `stub`: заведомо неправильная временная реализация;\nтестовый фреймворк — инструменты запуска и проверки тестов (у нас `bun:test`)',
            },
            {
              id: 'core-p3-l3-s2',
              title: 'Создай заглушку len()',
              kind: 'text',
              content:
                'Создай в проекте `js-algorithms` папку `string-utils` и файл `len.js` в ней:\n\n```\n# Linux / macOS / Git Bash:\nmkdir -p string-utils\ntouch string-utils/len.js\n\n# Windows (cmd):\nmkdir string-utils\ntype nul > string-utils\\len.js\n```\n\nФункция пока будет **заглушкой** — заведомо неправильной. Напиши в `string-utils/len.js`:\n\n```javascript\nexport function len(str) {}\n```\n\nТакая функция возвращает `undefined`. Тест будет ожидать **число**, поэтому гарантированно упадёт. В TDD заглушка должна быть максимально простой и падать на первом же тесте.',
            },
            {
              id: 'core-p3-l3-s3',
              title: 'Создай тест и запусти (RED)',
              kind: 'text',
              content:
                "Создай файл `string-utils/len.test.js`:\n\n```javascript\n// string-utils/len.test.js\nimport { describe, test, expect } from 'bun:test';\nimport { len } from './len.js';\n\ndescribe('Тесты len', () => {\n  test('должна вернуть 5 для строки \"hello\"', () => {\n    // тут твоя проверка работы функции\n  });\n});\n```\n\nЗаполни проверку: внутри `test` вызови `len('hello')` и сверь результат с `5` через `expect(...).toEqual(...)`.\n\n**Подсказка по импортам:**\n1. Вариант 1: начни печатать `import { describe` — редактор предложит автокомплит из `bun:test`\n2. Вариант 2: не делай импорт явно — начни писать `descr...`, выбери `describe` в автокомплите и нажми Enter. Редактор сам добавит импорт\n\nЗапусти тесты:\n\n```\nbun test\n```\n\nОжидаемый вывод — тест падает:\n\n```\n✗ должна вернуть 5 для строки \"hello\" [fail]\nExpected: 5\nReceived: undefined\n```\n\nЭто нормально! Мы на шаге RED — тест написан, код ещё не реализован. Падающий тест **подтверждает**, что тест рабочий и ловит несоответствие.",
            },
            {
              id: 'core-p3-l3-s4',
              title: 'Реализуй len() (GREEN)',
              kind: 'text',
              content:
                'Замени заглушку на реальную реализацию в `string-utils/len.js` — посимвольный подсчёт через цикл (не забудь правила: `.length` запрещён).\n\nЗапусти `bun test` — тест должен стать зелёным ✅.',
            },
            {
              id: 'core-p3-l3-s5',
              title: 'Добавь тесты на граничные случаи',
              kind: 'text',
              content:
                "Добавь в `string-utils/len.test.js` тесты для следующих случаев. Каждый случай — отдельный `test(...)`.\n\nТестовые случаи:\n- Должна вернуть `0` для пустой строки (`''`)\n- Должна вернуть `3` для строки из трёх пробелов (`'   '`)\n- Должна корректно считать кириллицу — `len('привет')` → `6`\n\nПосле добавления каждого теста запускай `bun test`. Реализация уже должна справляться со всеми тремя случаями — тесты должны быть зелёными. Если нет, исправляй реализацию.",
            },
            {
              id: 'core-p3-l3-s6',
              title: 'Добавь тесты на исключения',
              kind: 'text',
              content:
                "Добавь тесты, проверяющие что функция **выбрасывает ошибку** на некорректных входных данных.\n\n**Вспомни воркфлоу TDD для каждого теста:**\n1. Добавь тест — `bun test` → тест **должен упасть** (RED), потому что в реализации ещё нет такой проверки\n2. Допиши проверку в `string-utils/len.js` → тест **должен пройти** (GREEN)\n3. Убедись что предыдущие тесты не сломались\n\nТестовые случаи:\n- Должна выбросить `TypeError` если аргумент — число (`123`)\n- Должна выбросить `TypeError` если аргумент — `null`, `undefined`\n\nДля проверки исключений используй:\n```javascript\nexpect(() => len(123)).toThrow(TypeError);\n// или если хочешь проверить конкретный случай\nexpect(() => len(123)).toThrow('Аргумент должен быть строкой');\n```\n\nЗапусти `bun test` — все тесты должны гореть зелёным ✅.",
            },
            {
              id: 'core-p3-l3-s7',
              title: 'Первый коммит',
              kind: 'text',
              content:
                'Когда все тесты проходят — сохрани изменения в Git (ты знаешь все команды, вот последовательность):\n\n```\ngit add string-utils/len.js string-utils/len.test.js\ngit status\ngit commit -m "Реализовать функция len(str) через TDD"\n```\n\nСообщения коммитов — по правилам из урока 3 проекта 1: глагол, до 72 символов, понятно что сделано. Проверь историю: `git log --oneline` — появился осмысленный коммит.',
            },
          ],
        },
        {
          id: 'core-p3-l4',
          title: 'Таблица символов: ASCII и Unicode',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p3-l4-s1',
              title: 'ASCII и Unicode — таблица символов',
              kind: 'text',
              content:
                "Компьютер понимает только числа. Каждый символ — это **число** в таблице символов. Когда ты нажимаешь клавишу «A», клавиатура отправляет число 65, а видеокарта знает: «число 65 — нарисовать букву A».\n\n**ASCII** — первая стандартная таблица (1960-е), 128 символов, коды 0–127.\n\nОсновные группы ASCII:\n\n| Диапазон | Что |\n|----------|-----|\n| 10 | Перевод строки (`\\n`) |\n| 32 | Пробел |\n| 48–57 | Цифры `'0'`–`'9'` |\n| 65–90 | Заглавные латинские: `'A'`–`'Z'` |\n| 97–122 | Строчные латинские: `'a'`–`'z'` |\n\nТаблица ASCII: [asciitable.com](https://www.asciitable.com/)\n\nКлючевая закономерность: **строчная буква = заглавная + 32**. `'a'` = 97, `'A'` = 65. Разница всегда 32.\n\n**Unicode** — расширенная таблица (149 000+ символов), включает кириллицу, иероглифы, эмодзи. Первые 128 символов Unicode совпадают с ASCII.\n\nТаблица Unicode: [unicode-table.com](https://symbl.cc/en/unicode-table/)\n\n**Термины:**\nASCII — таблица из 128 символов, коды 0–127 (латиница, цифры, базовые знаки);\nUnicode — расширенная таблица символов: кириллица, эмодзи, иероглифы;\nкод символа — число символа в таблице (`'a'` → 97);\nлексикографическое сравнение — посимвольное слева направо по кодам, как слова в словаре",
            },
            {
              id: 'core-p3-l4-s2',
              title: 'Методы charCodeAt() и fromCodePoint()',
              kind: 'text',
              content:
                "Как ты уже знаешь из правил (урок 1), два метода **разрешены**:\n\n- `.charCodeAt(0)` — получить код символа\n- `String.fromCodePoint(код)` — получить символ по коду\n\nВыполни в консоли и проверь коды:\n\n```javascript\nconsole.log('A'.charCodeAt(0));  // 65\nconsole.log('a'.charCodeAt(0));  // 97\nconsole.log('0'.charCodeAt(0));  // 48\nconsole.log(' '.charCodeAt(0));  // 32 (пробел)\n\n// Обратно:\nconsole.log(String.fromCodePoint(65));  // 'A'\nconsole.log(String.fromCodePoint(97));  // 'a'\nconsole.log(String.fromCodePoint(32));  // ' '\n```\n\nПроверь закономерность: `'b'.charCodeAt(0) - 'B'.charCodeAt(0)` — всегда 32 для любой латинской пары.\n\nЭти методы — главный инструмент всех функций сравнения этого проекта.",
            },
            {
              id: 'core-p3-l4-s3',
              title: 'Лексикографическое сравнение строк',
              kind: 'text',
              content:
                "Строки сравниваются **посимвольно слева направо** по кодам символов. Как только символы различаются — результат определён. Если одна строка закончилась раньше — она меньше.\n\nЭтот принцип тебе уже знаком из жизни — именно так упорядочены слова в **словарях** и фамилии в **телефонном справочнике**:\n\n- «Иванов» идёт раньше «Петров», потому что `'И' < 'П'` — на первом же символе порядок определён\n- «Иванов» и «Иванчук» — первые четыре буквы одинаковые (И-в-а-н), смотрим пятую: `'о'` и `'ч'` → `'о' < 'ч'` → Иванов раньше\n- «Иван» и «Иванов» — первые 4 буквы совпадают, в «Иван» символы кончились, в «Иванов» ещё есть → «Иван» раньше (короткое слово идёт перед длинным)\n- «иванов» и «Иванов» — а вот тут сюрприз: строчная `'и'` имеет код **больше** чем заглавная `'И'`, поэтому в компьютерной сортировке «Иванов» пойдёт раньше «иванов». В бумажном словаре обычно такого разделения нет — это особенность компьютерного сравнения\n\nИменно поэтому в программировании такое упорядочивание называют **лексикографическим** (от греческого lexikon — словарь + grapho — пишу).\n\n**Разбор на примерах:**\n\n`'ab' < 'ac'`\nПервые символы `'a'` равны. Вторые: `'b'` (98) < `'c'` (99) → `true`.\n\n`'aa' < 'aaa'`\nПервые два символа равны. В первой строке символы кончились, во второй ещё есть → первая меньше → `true`.\n\n`'b' > 'aaaaa'`\nПервый символ: `'b'` (98) > `'a'` (97) → `true`. Длина не имеет значения — первый символ решил.\n\n`'aa' < 'aa '`\nПервые два символа равны. В `'aa'` символы кончились, в `'aa '` остался пробел (32) → `'aa'` короче → `true`.\n\n`'Zoo' < 'apple'`\nПервый символ: `'Z'` (90) < `'a'` (97) → `true`. Хотя в алфавите Z позже A, код `'Z'` меньше кода `'a'`, потому что **все заглавные меньше всех строчных**.",
            },
            {
              id: 'core-p3-l4-s4',
              title: 'Предскажи результат сравнения строк',
              kind: 'text',
              content:
                "Для каждого выражения предскажи результат (`true` / `false`) и объясни **почему**, опираясь на коды символов. Затем проверь себя в консоли.\n\n```\n'apple' < 'banana'\n'Zoo' < 'apple'\n'aa' < 'aaa'\n'aa' < 'aa '\n' a' < 'aa'    // пробел в начале\n'b' > 'aaaaa'\n'10' < '2'     // внимание — это строки, не числа!\n'A' < 'a'\n'hello' === \"hello\"\n'я' < 'а'      // оба кириллицы\n```",
            },
            {
              id: 'core-p3-l4-s5',
              title: 'Контрольные вопросы по сравнению строк',
              kind: 'text',
              content:
                "Ответь:\n1. Почему `'Zoo' < 'apple'`, хотя в алфавите Z позже A?\n2. Почему `'aa' < 'aa '`? Что добавляет пробел в конец строки с точки зрения сравнения?\n3. Почему `'10' < '2'` как строки, но `10 > 2` как числа? В чём разница?",
            },
          ],
        },
        {
          id: 'core-p3-l5',
          title: 'Функция isEqual()',
          estimatedMinutes: 30,
          steps: [
            {
              id: 'core-p3-l5-s1',
              title: 'Реализуй isEqual() через TDD',
              kind: 'text',
              content:
                "Реализуй функцию `isEqual(a, b)` — посимвольное сравнение двух строк на равенство. Создай файлы `string-utils/is-equal.js` и `string-utils/is-equal.test.js`, следуй TDD.\n\n**Функция принимает:**\n- `a`: `string` — первая строка\n- `b`: `string` — вторая строка\n\n**Функция возвращает:** `boolean` — `true` если строки посимвольно равны, `false` если нет.\n\n**Термины:**\nсигнатура функции — имя, что принимает и что возвращает;\n`boolean` — логический тип: `true` или `false`;\nпосимвольное сравнение — сравнение по одному символу за раз\n\n**Напоминание по TDD:**\n- Создай `string-utils/is-equal.js` с заглушкой\n- Создай `string-utils/is-equal.test.js` с первым тестовым случаем\n- Запусти (RED) → реализуй (GREEN) → добавляй тесты по одному\n\nТестовые случаи (каждый — отдельный `test(...)`):\n- Должна вернуть `true` для равных строк (`'hello'`, `'hello'`)\n- Должна вернуть `true` для равных пустых строк (`''`, `''`)\n- Должна вернуть `false` для разных строк одинаковой длины (`'hello'`, `'world'`)\n- Должна вернуть `false` для строк разной длины (`'hi'`, `'hello'`)\n- Должна вернуть `false` если в конце есть пробел (`'hi'`, `'hi '`)\n- Должна вернуть `false` если одна строка пустая, а другая нет (`''`, `'a'`)\n- Должна вернуть `false` если в начале есть пробел (`' a'`, `'a'`)\n- Должна вернуть `false` если количество пробелов различается (`'a b'`, `'a  b'`)\n- Должна вернуть `true` для кириллицы (`'привет'`, `'привет'`)\n- Должна выбросить `TypeError` если первый аргумент не строка (`123`, `'hello'`)\n- Должна выбросить `TypeError` если второй аргумент не строка (`'hello'`, `null`)",
            },
            {
              id: 'core-p3-l5-s2',
              title: 'Зафиксируй изменения в Git',
              kind: 'text',
              content:
                'Когда все тесты пройдут — сохрани изменения:\n\n```\ngit add string-utils/is-equal.js string-utils/is-equal.test.js\ngit status\ngit commit -m "Реализовать isEqual — посимвольное сравнение строк"\n```',
            },
          ],
        },
        {
          id: 'core-p3-l6',
          title: 'Функции isNotEqual, isMore, isLess',
          estimatedMinutes: 35,
          steps: [
            {
              id: 'core-p3-l6-s1',
              title: 'Функция isNotEqual(a, b)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l6-s2',
              title: 'Функция isMore(a, b)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l6-s3',
              title: 'Функция isLess(a, b)',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p3-l7',
          title: 'Функции isMoreOrEqual и isLessOrEqual',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p3-l7-s1',
              title: 'Запуск тестов: фильтрация',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l7-s2',
              title: 'Запуск тестов: режимы',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l7-s3',
              title: 'Функция isMoreOrEqual(a, b)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l7-s4',
              title: 'Функция isLessOrEqual(a, b)',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p3-l8',
          title: 'Пуш ветки и создание Pull Request',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p3-l8-s1',
              title: 'Финальный прогон всех тестов',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l8-s2',
              title: 'Пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l8-s3',
              title: 'Создание Pull Request',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l8-s4',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p3-l9',
          title: 'ДЗ: статьи про кодировки и TDD (опционально)',
          estimatedMinutes: 40,
          steps: [
            {
              id: 'core-p3-l9-s1',
              title: 'На выбор: две статьи',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p3-l9-s2',
              title: 'Конспект и сдача (если читал)',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p4',
      title: 'Код-ревью в боевых условиях',
      goal: 'Провести кодовый PR из П3 через полный ревью-цикл: чат → ревью студентов → правки → повторное ревью → 2 апрува → первый боевой мерж',
      result:
        'PR с 7 функциями смержен в main; студент и получил, и сделал содержательные кодовые ревью; сформулирован личный чек-лист «перед PR»',
      lessons: [
        {
          id: 'core-p4-l1',
          title: 'Твой PR глазами ревьюера',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p4-l1-s1',
              title: 'Посмотри на свой PR со стороны',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l1-s2',
              title: 'Чек-лист самопроверки',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p4-l2',
          title: 'Как читать чужой код',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p4-l2-s1',
              title: 'Порядок чтения: сигнатура → тесты → реализация',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l2-s2',
              title: 'На что смотреть',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l2-s3',
              title: 'Чем ревью кода отличается от ревью текста',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l2-s4',
              title: 'Практика: мысленный прогон',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p4-l3',
          title: 'Практика: ревью кодового PR одногруппника',
          estimatedMinutes: 30,
          steps: [
            {
              id: 'core-p4-l3-s1',
              title: 'Найди кодовый PR для ревью',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l3-s2',
              title: 'Проведи ревью',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l3-s3',
              title: 'Вердикт и рефлексия',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p4-l4',
          title: 'Разбор пришедших замечаний',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p4-l4-s1',
              title: 'Вернись к уроку, когда придут комментарии',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l4-s2',
              title: 'Категории и позиция по каждому',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p4-l5',
          title: 'Fix-коммиты в ветку',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p4-l5-s1',
              title: 'Правки прямо в feature-ветке',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l5-s2',
              title: 'Ответы на комментарии',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p4-l6',
          title: 'Повторное ревью и апрувы',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p4-l6-s1',
              title: 'Запроси повторное ревью',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l6-s2',
              title: 'Жди повторного прохода: 2 апрува — зелёный свет',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l6-s3',
              title:
                'Пока ждёшь апрувов: статьи о парном программировании (на выбор)',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p4-l7',
          title: 'Первый боевой мерж',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p4-l7-s1',
              title: 'Финальная проверка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l7-s2',
              title: 'Мерж через интерфейс GitHub',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l7-s3',
              title: 'Обновление локального main',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l7-s4',
              title: 'Очистка локальных веток',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p4-l8',
          title: 'Ретро: опыт-выводы',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p4-l8-s1',
              title: 'Что дало ревью + личный чек-лист',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p4-l8-s2',
              title: 'Итоги цикла и что дальше',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p5',
      title: 'Поиск подстрок',
      goal: 'Реализовать алгоритмы поиска подстрок; новый материал — полный цикл «проблема → решение → результат → выводы»; merge и конфликты — вовремя, перед боевым мержем',
      result:
        'PR с 6 функциями поиска подстрок; пройден цикл ветка → push → PR → ревью → правки → мерж — уже без отдельного «ревью-проекта», по накатанной',
      lessons: [
        {
          id: 'core-p5-l1',
          title: 'Проблема: поиск подстроки',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p5-l1-s1',
              title: 'Где ты встречаешь поиск подстроки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l1-s2',
              title: 'Формальная постановка и наивный алгоритм',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l1-s3',
              title: 'Ветка проекта',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p5-l2',
          title: 'Функция indexOf(str, search)',
          estimatedMinutes: 40,
          steps: [
            {
              id: 'core-p5-l2-s1',
              title: 'Реализация indexOf() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l2-s2',
              title: 'Коммит',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p5-l3',
          title: 'Функции includes(), startsWith(), endsWith()',
          estimatedMinutes: 40,
          steps: [
            {
              id: 'core-p5-l3-s1',
              title: 'includes()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l3-s2',
              title: 'startsWith()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l3-s3',
              title: 'endsWith()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l3-s4',
              title: 'Коммит',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p5-l4',
          title: 'Функция reverse(str)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p5-l4-s1',
              title: 'Реализация reverse() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l4-s2',
              title: 'Коммит',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p5-l5',
          title: 'Функция repeat(str, count)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p5-l5-s1',
              title: 'Реализация repeat() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l5-s2',
              title: 'Коммит',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p5-l6',
          title: 'Слияние веток и конфликты',
          estimatedMinutes: 35,
          steps: [
            {
              id: 'core-p5-l6-s1',
              title: 'Теория: слияние веток',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l6-s2',
              title: 'Практика: fast-forward merge',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l6-s3',
              title: 'Практика: создай конфликт и разреши его',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l6-s4',
              title: 'Откат: «эксперимент был тупиком»',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l6-s5',
              title: 'Закрепление',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p5-l7',
          title: 'Пуш ветки, PR, сообщение в чат',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p5-l7-s1',
              title: 'Финальный прогон и пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l7-s2',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l7-s3',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p5-l8',
          title: 'Ревью-цикл и финальный мерж',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p5-l8-s1',
              title: 'Ревью-цикл: напоминания',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l8-s2',
              title: 'Мерж и чистка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p5-l8-s3',
              title: 'Осмысление итогов',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p6',
      title: 'JSDoc и трансформация строк',
      goal: 'Освоить JSDoc, задокументировать существующий код и реализовать 8 функций трансформации строк с граничными случаями и обработкой кодов символов',
      result:
        'Весь существующий код задокументирован по JSDoc (прямой пуш в main); PR с 8 функциями в папке string-utils/, задокументированными по стандарту JSDoc',
      lessons: [
        {
          id: 'core-p6-l1',
          title: 'JSDoc: документирование функций',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p6-l1-s1',
              title: 'Зачем документировать код',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l1-s2',
              title: 'Хороший и плохой JSDoc: примеры',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l1-s3',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l2',
          title: 'Документируем существующий код',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p6-l2-s1',
              title: 'Подготовка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l2-s2',
              title: 'Разминочные len() и isEqual()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l2-s3',
              title: 'Прямой пуш документации в main — и когда это допустимо',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l2-s4',
              title: 'Правило: JSDoc сразу после заглушки в TDD-цикле',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l3',
          title: 'Проблема: трансформация строк',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p6-l3-s1',
              title: 'Состав API проекта — 8 функций',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l3-s2',
              title: 'Правила реализации',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l3-s3',
              title: 'Ветка проекта — обязательна для нового кода',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l4',
          title: 'Функция substring(str, start, end)',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p6-l4-s1',
              title: 'Реализация substring() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l4-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l5',
          title: 'Функция slice(str, start, end)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p6-l5-s1',
              title: 'Реализация slice() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l5-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l6',
          title: 'Функция trim(str)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p6-l6-s1',
              title: 'Реализация trim() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l6-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l7',
          title: 'Функция replace(str, search, replacement)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p6-l7-s1',
              title: 'Реализация replace() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l7-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l8',
          title: 'Функция replaceAll(str, search, replacement)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p6-l8-s1',
              title: 'Реализация replaceAll() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l8-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l9',
          title: 'Функция pad(str, length, char, side)',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p6-l9-s1',
              title: 'Реализация pad() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l9-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l10',
          title: 'Функции upperCase() и lowerCase()',
          estimatedMinutes: 30,
          steps: [
            {
              id: 'core-p6-l10-s1',
              title: 'Реализация upperCase() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l10-s2',
              title: 'Реализация lowerCase() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l10-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l11',
          title: 'Пуш ветки, PR, сообщение в чат',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p6-l11-s1',
              title: 'Финальный прогон и пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l11-s2',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l11-s3',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p6-l12',
          title: 'Ревью-цикл, финальный мерж и ретро',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p6-l12-s1',
              title: 'Ревью-цикл: напоминания',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l12-s2',
              title: 'Мерж и чистка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p6-l12-s3',
              title: 'Ретро проекта',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p7',
      title: 'Массивы: структура и базовые операции',
      goal: 'Освоить массив как структуру данных, понять мутабельность, реализовать 9 базовых функций для работы с массивами через TDD',
      result:
        'PR с 9 функциями в папке array-utils/: len, at, push, pop, unshift, shift, indexOf, lastIndexOf, includes — задокументированными по JSDoc, с явной отметкой мутабельности',
      lessons: [
        {
          id: 'core-p7-l1',
          title: 'Проблема: массивы',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l1-s1',
              title: 'Зачем нужен массив',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l1-s2',
              title: 'Состав API проекта — 9 функций',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l1-s3',
              title: 'Ветка проекта',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l2',
          title: 'Мутабельность: изменение массива «на месте»',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l2-s1',
              title: 'Что такое мутабельность',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l2-s2',
              title: 'Практика: мутабельная или иммутабельная?',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l2-s3',
              title: 'Почему мутабельность опасна',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l2-s4',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l3',
          title: 'Как тестировать мутабельные функции',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l3-s1',
              title: 'Два результата теста',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l3-s2',
              title: 'Тесты всегда независимы',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l3-s3',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l4',
          title: 'Функция len(arr) — подсчёт элементов массива',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p7-l4-s1',
              title: 'Реализация len(arr) через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l4-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l5',
          title: 'Функция at(arr, index) — доступ по индексу',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p7-l5-s1',
              title: 'Реализация at() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l5-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l6',
          title: 'Функция push(arr, item) — добавление в конец',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l6-s1',
              title: 'Подсказка: test API для проверки массивов',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l6-s2',
              title: 'Реализация push() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l6-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l7',
          title: 'Функция pop(arr) — удаление с конца',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l7-s1',
              title: 'Оператор delete',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l7-s2',
              title: 'Реализация pop() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l7-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l8',
          title: 'Функции unshift(arr, item) и shift(arr)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l8-s1',
              title: 'Реализация unshift() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l8-s2',
              title: 'Реализация shift() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l8-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l9',
          title: 'Функция indexOf(arr, item) — поиск элемента в массиве',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p7-l9-s1',
              title: 'Реализация indexOf() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l9-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l10',
          title: 'Функции lastIndexOf(arr, item) и includes(arr, item)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l10-s1',
              title: 'Реализация lastIndexOf() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l10-s2',
              title: 'Реализация includes() через композицию',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l10-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l11',
          title: 'Пуш ветки, PR, сообщение в чат',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p7-l11-s1',
              title: 'Финальный прогон и пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l11-s2',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l11-s3',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p7-l12',
          title: 'Ревью-цикл, финальный мерж и ретро',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p7-l12-s1',
              title: 'Ревью-цикл: напоминания',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l12-s2',
              title: 'Мерж и чистка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p7-l12-s3',
              title: 'Ретро проекта',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p8',
      title: 'Массивы: трансформация',
      goal: 'Реализовать 6 функций трансформации массивов: fill, reverse, concat, slice, join, splice — с явной разметкой мутабельности/иммутабельности',
      result:
        'PR с 6 функциями в папке array-utils/: fill, reverse, concat, slice, join, splice — задокументированными по JSDoc, с явной отметкой мутабельности/иммутабельности',
      lessons: [
        {
          id: 'core-p8-l1',
          title: 'Проблема: трансформация массивов',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'core-p8-l1-s1',
              title: 'Состав API проекта — 6 функций',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l1-s2',
              title: 'Ветка проекта',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l2',
          title: 'Функция fill(arr, value, start, end)',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p8-l2-s1',
              title: 'Реализация fill() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l2-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l3',
          title: 'Функция reverse(arr) — переворот массива на месте',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p8-l3-s1',
              title: 'Реализация reverse() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l3-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l4',
          title: 'Функция concat(arr1, arr2) — объединение массивов',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p8-l4-s1',
              title: 'Реализация concat() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l4-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l5',
          title: 'Функция slice(arr, start, end) — копирование подмассива',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'core-p8-l5-s1',
              title: 'Реализация slice() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l5-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l6',
          title: 'Функция join(arr, separator) — склеивание массива в строку',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p8-l6-s1',
              title: 'Реализация join() через TDD',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l6-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l7',
          title: 'Функция splice(arr, start, deleteCount, ...items)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p8-l7-s1',
              title: 'Реализация splice() — часть 1: только удаление',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l7-s2',
              title: 'Реализация splice() — часть 2: вставка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l7-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l8',
          title: 'Пуш ветки, PR, сообщение в чат',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p8-l8-s1',
              title: 'Финальный прогон и пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l8-s2',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l8-s3',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p8-l9',
          title: 'Ревью-цикл, финальный мерж и ретро',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p8-l9-s1',
              title: 'Ревью-цикл: напоминания',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l9-s2',
              title: 'Мерж и чистка',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p8-l9-s3',
              title: 'Ретро проекта',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p9',
      title: 'Массивы: итеративные методы',
      goal: 'Освоить callback-паттерн для перебора массивов, реализовать 5 итеративных методов: forEach, map, filter, some, every — включая ранний выход',
      result:
        'PR с 5 функциями в папке arrays/: forEach, map, filter, some, every — задокументированными по JSDoc, все иммутабельные, some/every с ранним выходом',
      lessons: [
        {
          id: 'core-p9-l1',
          title: 'Функция forEach(arr, callback) — перебор массива',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'core-p9-l1-s1',
              title: 'Ветка проекта',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l1-s2',
              title: 'Реализация forEach()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l1-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p9-l2',
          title: 'Функция map(arr, callback) — трансформация массива',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p9-l2-s1',
              title: 'Реализация map()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l2-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p9-l3',
          title: 'Функция filter(arr, callback) — фильтрация массива',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p9-l3-s1',
              title: 'Реализация filter()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l3-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p9-l4',
          title: 'Функция some(arr, callback) — проверка «хотя бы один»',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p9-l4-s1',
              title: 'Реализация some()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l4-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p9-l5',
          title: 'Функция every(arr, callback) — проверка «все»',
          estimatedMinutes: 10,
          steps: [
            {
              id: 'core-p9-l5-s1',
              title: 'Реализация every()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l5-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p9-l6',
          title: 'Пуш ветки, PR и сообщение в чат',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p9-l6-s1',
              title: 'Финальный прогон и пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l6-s2',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l6-s3',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p9-l6-s4',
              title: 'Ревью-цикл, мерж и ретро: напоминания',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p10',
      title: 'Итеративные методы: find, reduce, flat',
      goal: 'Освоить продвинутые итеративные методы: поиск с ранним выходом (find, findIndex), свёртку (reduce) и рекурсивное разглаживание (flat)',
      result:
        'PR с 4 функциями в папке arrays/: find, findIndex, reduce, flat — задокументированными по JSDoc, все иммутабельные, find/findIndex с ранним выходом, reduce с двумя режимами, flat через рекурсию',
      lessons: [
        {
          id: 'core-p10-l1',
          title:
            'Функции find(arr, callback) и findIndex(arr, callback) — поиск в массиве',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p10-l1-s1',
              title: 'Ветка проекта',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l1-s2',
              title: 'Реализация findIndex()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l1-s3',
              title: 'Реализация find()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l1-s4',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p10-l2',
          title:
            'Функция reduce(arr, callback, initialValue) — свёртка массива',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p10-l2-s1',
              title: 'Реализация reduce()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l2-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p10-l3',
          title: 'Функция flat(arr, depth) — разглаживание вложенных массивов',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p10-l3-s1',
              title: 'Реализация flat()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l3-s2',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p10-l4',
          title: 'Финальный прогон, PR и сообщение в чат',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p10-l4-s1',
              title: 'Финальный прогон и пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l4-s2',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l4-s3',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l4-s4',
              title: 'Ревью-цикл: напоминания',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p10-l4-s5',
              title: 'Мерж и ретро',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p11',
      title: 'Объекты: методы и глубокая обработка',
      goal: 'Освоить объект как структуру данных, реализовать keys/values/entries, глубокое копирование и сравнение объектов через рекурсию',
      result:
        'PR с 5 функциями в папке objects/: keys, values, entries, cloneDeep, isEqualDeep — все иммутабельные, values/entries через композицию с keys, cloneDeep/isEqualDeep рекурсивные',
      lessons: [
        {
          id: 'core-p11-l1',
          title: 'Объекты и функция keys(obj)',
          estimatedMinutes: 18,
          steps: [
            {
              id: 'core-p11-l1-s1',
              title: 'Ветка проекта',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l1-s2',
              title: 'Объекты и for...in',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l1-s3',
              title: 'Реализация keys(obj)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l1-s4',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l1-s5',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p11-l2',
          title: 'Функции values(obj) и entries(obj)',
          estimatedMinutes: 18,
          steps: [
            {
              id: 'core-p11-l2-s1',
              title: 'Реализация values(obj)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l2-s2',
              title: 'Реализация entries(obj)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l2-s3',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l2-s4',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p11-l3',
          title: 'Глубокое копирование: cloneDeep(obj)',
          estimatedMinutes: 22,
          steps: [
            {
              id: 'core-p11-l3-s1',
              title: 'Поверхностное копирование — смотрим на проблему',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l3-s2',
              title: 'Реализация cloneDeep()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l3-s3',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l3-s4',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p11-l4',
          title: 'Глубокое сравнение: isEqualDeep(a, b)',
          estimatedMinutes: 22,
          steps: [
            {
              id: 'core-p11-l4-s1',
              title: 'Реализация isEqualDeep()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l4-s2',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l4-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p11-l5',
          title: 'Финальный прогон проекта 11',
          estimatedMinutes: 12,
          steps: [
            {
              id: 'core-p11-l5-s1',
              title: 'Полный прогон тестов',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l5-s2',
              title: 'Проверка JSDoc',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l5-s3',
              title: 'Ручная проверка цепочки функций',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l5-s4',
              title: 'Состояние репозитория',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p11-l6',
          title: 'Пуш ветки, PR и сообщение в чат',
          estimatedMinutes: 15,
          steps: [
            {
              id: 'core-p11-l6-s1',
              title: 'Пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l6-s2',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l6-s3',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p11-l6-s4',
              title: 'Ревью-цикл, мерж и ретро: напоминания',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p12',
      title: 'Сортировка и бинарный поиск',
      goal: 'Реализовать четыре алгоритма сортировки и бинарный поиск, измерить их скорость',
      result:
        'PR с 5 функциями в папке sorting/ (bubbleSort, insertionSort, selectionSort, quickSort, binarySearch) и бенчмарком скорости; все иммутабельны, используют собственные реализации',
      lessons: [
        {
          id: 'core-p12-l1',
          title: 'Сортировка пузырьком (bubble sort)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p12-l1-s1',
              title: 'О чём этот проект',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l1-s2',
              title: 'Только нативный JS',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l1-s3',
              title: 'Ветка проекта',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l1-s4',
              title: 'Реализация bubbleSort()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l1-s5',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l1-s6',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l1-s7',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p12-l2',
          title: 'Сортировка вставками (insertion sort)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p12-l2-s1',
              title: 'Реализация insertionSort()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l2-s2',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l2-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l2-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p12-l3',
          title: 'Сортировка выбором (selection sort)',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p12-l3-s1',
              title: 'Реализация selectionSort()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l3-s2',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l3-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l3-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p12-l4',
          title: 'Быстрая сортировка (quick sort)',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p12-l4-s1',
              title: 'Реализация quickSort()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l4-s2',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l4-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l4-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p12-l5',
          title: 'Бинарный поиск: ищем в отсортированном массиве',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p12-l5-s1',
              title: 'Реализация binarySearch()',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l5-s2',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l5-s3',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l5-s4',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p12-l6',
          title: 'Измеряем скорость: бенчмарк сортировок и поиска',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p12-l6-s1',
              title: 'Зачем измерять и как правильно',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s2',
              title: 'Нативный JS: почему это важно для замера',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s3',
              title: 'Скрипт замера: создай файл sorting/sort-benchmark.js',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s4',
              title: 'Разбери, что делает скрипт',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s5',
              title: 'Если что-то пойдет не так',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s6',
              title: 'Запусти стенд',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s7',
              title: 'Запиши результаты',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s8',
              title: 'Эксперимент: отсортированный массив',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s9',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s10',
              title: 'Сохрани изменения',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l6-s11',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p12-l7',
          title: 'Финальный PR и сравнение алгоритмов',
          estimatedMinutes: 25,
          steps: [
            {
              id: 'core-p12-l7-s1',
              title: 'Сформулируй выводы',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l7-s2',
              title: 'Финальный прогон и пуш ветки',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l7-s3',
              title: 'Создание PR по шаблону',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l7-s4',
              title: 'Сообщение в чат',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l7-s5',
              title: 'Ревью-цикл, мерж и ретро: напоминания',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p12-l7-s6',
              title: 'Что дальше',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
    {
      id: 'core-p13',
      title: 'Сложность алгоритмов и структуры данных',
      goal: 'Научиться оценивать сложность алгоритмов через O-нотацию, понять связь между структурами данных и производительностью',
      result:
        'Студент умеет определять O-сложность своих функций (включая сортировки и бинарный поиск), понимает компромиссы между массивом, связанным списком и BST, провёл ретроспективу всего модуля',
      lessons: [
        {
          id: 'core-p13-l1',
          title: 'Сложность алгоритмов: O-нотация',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p13-l1-s1',
              title: 'Зачем вообще оценивать сложность',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s2',
              title: 'O-нотация — язык сложности',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s3',
              title: 'O(1) — константная сложность',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s4',
              title: 'O(n) — линейная сложность',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s5',
              title: 'O(n²) — квадратичная сложность',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s6',
              title: 'O(n log n) — сложность твоей quickSort',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s7',
              title: 'O(log n) — логарифмическая сложность',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s8',
              title: 'Как оценить сложность — три правила',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s9',
              title: 'Вопросы на понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s10',
              title: 'Оцени свои функции',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s11',
              title: 'Сохрани понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l1-s12',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p13-l2',
          title: 'Тренировка: определяем сложность по коду',
          estimatedMinutes: 18,
          steps: [
            {
              id: 'core-p13-l2-s1',
              title: 'Разминка: задачи A–E',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s2',
              title: 'Сверяем ответы A–E',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s3',
              title: 'Задача F: primesUpTo (посложнее)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s4',
              title: 'Задачи H–J: твои сортировки из проекта 12',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s5',
              title: 'Сверяем ответы H–J',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s6',
              title: 'Задача G: найди ошибку',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s7',
              title: 'Когда константа имеет значение',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s8',
              title: 'Сохрани понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l2-s9',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p13-l3',
          title: 'Структуры данных: массив, связанный список, дерево',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p13-l3-s1',
              title: 'Почему структура данных имеет значение',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l3-s2',
              title: 'Массив — знакомый, но не идеальный',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l3-s3',
              title: 'Связанный список — зеркальный компромисс',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l3-s4',
              title: 'Бинарное дерево поиска (BST)',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l3-s5',
              title: 'Три структуры — три компромисса',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l3-s6',
              title: 'Прикладные вопросы',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l3-s7',
              title: 'Сохрани понимание',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l3-s8',
              title: 'Термины урока',
              kind: 'text',
              content: null,
            },
          ],
        },
        {
          id: 'core-p13-l4',
          title: 'Сложность всего модуля: смотрим назад',
          estimatedMinutes: 20,
          steps: [
            {
              id: 'core-p13-l4-s1',
              title: 'Оцени сложность всех своих функций',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l4-s2',
              title: 'Найди узкие места',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l4-s3',
              title: 'Что если бы структура была другой',
              kind: 'text',
              content: null,
            },
            {
              id: 'core-p13-l4-s4',
              title: 'Итоги модуля 2',
              kind: 'text',
              content: null,
            },
          ],
        },
      ],
    },
  ],
};

export const modules: readonly ModuleInfo[] = [syntax, core];
