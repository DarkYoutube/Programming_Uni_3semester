import { ApiError } from './errors.js';

const ALLOWED_FILTER_KEYS = new Set(['completed', 'priority', 'categoryId', 'q']);
const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high']);

export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }

  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) {
    return null;
  }

  return value;
}

export function parseFilters(searchParams) {
  const seenKeys = new Set();

  for (const key of searchParams.keys()) {
    if (!ALLOWED_FILTER_KEYS.has(key)) {
      throw new ApiError(400, 'INVALID_QUERY', `Неизвестный параметр запроса: ${key}.`);
    }
    if (seenKeys.has(key)) {
      throw new ApiError(400, 'INVALID_QUERY', `Повторяющийся параметр запроса: ${key}.`);
    }
    seenKeys.add(key);
  }

  const filters = {
    completed: null,
    priority: null,
    categoryId: null,
    q: '',
  };

  if (searchParams.has('completed')) {
    const rawCompleted = searchParams.get('completed');
    if (rawCompleted !== 'true' && rawCompleted !== 'false') {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр completed должен быть строго true или false.');
    }
    filters.completed = rawCompleted === 'true';
  }

  if (searchParams.has('priority')) {
    const rawPriority = searchParams.get('priority');
    if (!ALLOWED_PRIORITIES.has(rawPriority)) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр priority должен быть low, medium или high.');
    }
    filters.priority = rawPriority;
  }

  if (searchParams.has('categoryId')) {
    const rawCategoryId = searchParams.get('categoryId');
    const parsedCategoryId = parsePositiveId(rawCategoryId);
    if (parsedCategoryId === null) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр categoryId должен быть положительным целым числом.');
    }
    filters.categoryId = parsedCategoryId;
  }

  if (searchParams.has('q')) {
    const trimmedQuery = searchParams.get('q').trim();
    if (trimmedQuery.length > 100) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр q не должен превышать 100 символов после обрезки пробелов.');
    }
    filters.q = trimmedQuery;
  }

  return filters;
}
