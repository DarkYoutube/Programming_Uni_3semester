import { ApiError } from './errors.js';

const PRIORITIES = new Set(['low', 'medium', 'high']);
// Разрешённые поля для создания (POST) и обновления (PATCH)
const POST_FIELDS = new Set(['title', 'priority', 'categoryId']);
const PATCH_FIELDS = new Set(['title', 'priority', 'categoryId', 'completed']);

export function validateTaskInput(value, { partial = false, categoryIds } = {}) {
  // 1. Проверяем, что прислали именно обычный объект (не null, не массив, не строку и т.д.)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Тело запроса должно быть JSON-объектом.', {
      body: 'Ожидается JSON-объект.',
    });
  }

  // Выбираем список разрешённых полей в зависимости от режима (PATCH или POST)
  const allowedFields = partial ? PATCH_FIELDS : POST_FIELDS;
  const keys = Object.keys(value);

  // Для PATCH нельзя присылать пустой объект {}
  if (partial && keys.length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Не переданы поля для обновления.', {
      body: 'Укажите хотя бы одно поле для обновления.',
    });
  }

  // Создаём объект без прототипа, чтобы безопасно записывать любые имена ключей (даже '__proto__')
  const details = Object.create(null);
  const result = {};

  // 2. Ищем неизвестные или запрещённые поля (например, id или completed при POST)
  for (const key of keys) {
    if (!allowedFields.has(key)) {
      details[key] = `Поле "${key}" не поддерживается или запрещено.`;
    }
  }

  // 3. Проверяем обязательные поля при создании (POST)
  if (!partial) {
    if (!Object.hasOwn(value, 'title')) details.title = 'Название обязательно.';
    if (!Object.hasOwn(value, 'priority')) details.priority = 'Приоритет обязателен.';
    if (!Object.hasOwn(value, 'categoryId')) details.categoryId = 'Категория обязательна.';
  }

  // 4. Проверяем поле title, если оно передано
  if (Object.hasOwn(value, 'title')) {
    if (typeof value.title !== 'string') {
      details.title = 'Название должно быть строкой.';
    } else {
      const trimmed = value.title.trim();
      if (trimmed.length < 1 || trimmed.length > 100) {
        details.title = 'Название должно содержать от 1 до 100 символов.';
      } else {
        result.title = trimmed; // Сохраняем очищенную от пробелов строку
      }
    }
  }

  // 5. Проверяем поле priority, если оно передано
  if (Object.hasOwn(value, 'priority')) {
    if (typeof value.priority !== 'string' || !PRIORITIES.has(value.priority)) {
      details.priority = 'Приоритет должен быть low, medium или high.';
    } else {
      result.priority = value.priority;
    }
  }

  // 6. Проверяем поле categoryId, если оно передано
  if (Object.hasOwn(value, 'categoryId')) {
    const id = value.categoryId;
    if (!Number.isSafeInteger(id) || id <= 0) {
      details.categoryId = 'Категория должна быть положительным целым числом.';
    } else if (categoryIds && !categoryIds.has(id)) {
      details.categoryId = 'Указанная категория не существует.';
    } else {
      result.categoryId = id;
    }
  }

  // 7. Проверяем поле completed (разрешено только при PATCH)
  if (partial && Object.hasOwn(value, 'completed')) {
    if (typeof value.completed !== 'boolean') {
      details.completed = 'Статус выполнения должен быть true или false.';
    } else {
      result.completed = value.completed;
    }
  }

  // 8. Если нашлась хотя бы одна ошибка — выбрасываем её со всеми деталями
  if (Object.keys(details).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.', details);
  }

  return result;
}
