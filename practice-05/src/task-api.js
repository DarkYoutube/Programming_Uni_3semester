import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function normalizeTaskFilters(filters = {}) {
  if (!isPlainObject(filters)) {
    throw new TypeError("Фильтры должны передаваться в виде объекта.");
  }

  for (const key of Object.keys(filters)) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new TypeError(`Неизвестный фильтр: ${key}.`);
    }
  }

  const normalized = {};

  if ("completed" in filters && filters.completed !== undefined) {
    if (typeof filters.completed !== "boolean") {
      throw new TypeError("Фильтр completed должен быть логическим значением.");
    }
    normalized.completed = filters.completed;
  }

  if ("priority" in filters && filters.priority !== undefined) {
    if (typeof filters.priority !== "string" || !ALLOWED_PRIORITIES.has(filters.priority)) {
      throw new TypeError("Фильтр priority должен быть low, medium или high.");
    }
    normalized.priority = filters.priority;
  }

  if ("categoryId" in filters && filters.categoryId !== undefined) {
    if (!isPositiveSafeInteger(filters.categoryId)) {
      throw new TypeError("Фильтр categoryId должен быть положительным целым числом.");
    }
    normalized.categoryId = filters.categoryId;
  }

  if ("q" in filters && filters.q !== undefined) {
    if (typeof filters.q !== "string") {
      throw new TypeError("Фильтр q должен быть строкой.");
    }
    const trimmed = filters.q.trim();
    if (trimmed.length > 100) {
      throw new TypeError("Фильтр q не должен превышать 100 символов.");
    }
    if (trimmed.length > 0) {
      normalized.q = trimmed;
    }
  }

  return normalized;
}

function validateUniqueCollection(items, validator, label) {
  if (!Array.isArray(items)) {
    throw invalidResponse(`Поле data для ${label} должно быть массивом.`);
  }

  const seenIds = new Set();
  for (const item of items) {
    if (!validator(item)) {
      throw invalidResponse(`Элемент коллекции ${label} не соответствует контракту.`);
    }
    if (seenIds.has(item.id)) {
      throw invalidResponse(`Обнаружен дублирующийся id ${item.id} в коллекции ${label}.`);
    }
    seenIds.add(item.id);
  }
}

export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("Требуется клиент с методом requestJson.");
  }

  async function getTasks(filters = {}) {
    const query = normalizeTaskFilters(filters);
    const hasQuery = Object.keys(query).length > 0;
    const payload = await client.requestJson("/tasks", hasQuery ? { query } : undefined);

    if (!isPlainObject(payload)) {
      throw invalidResponse("Ответ /tasks должен быть объектом.");
    }

    validateUniqueCollection(payload.data, isTask, "tasks");

    if (!isPlainObject(payload.meta) || payload.meta.total !== payload.data.length) {
      throw invalidResponse("Некорректное поле meta.total в ответе /tasks.");
    }

    return {
      tasks: payload.data,
      meta: payload.meta,
    };
  }

  async function getTaskById(id) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id задачи должен быть положительным целым числом.");
    }

    const payload = await client.requestJson(`/tasks/${id}`);
    if (!isPlainObject(payload) || !isTask(payload.data) || payload.data.id !== id) {
      throw invalidResponse("Ответ /tasks/:id не соответствует контракту задачи.");
    }

    return payload.data;
  }

  async function getCategories() {
    const payload = await client.requestJson("/categories");

    if (!isPlainObject(payload)) {
      throw invalidResponse("Ответ /categories должен быть объектом.");
    }

    validateUniqueCollection(payload.data, isCategory, "categories");

    if (!isPlainObject(payload.meta) || payload.meta.total !== payload.data.length) {
      throw invalidResponse("Некорректное поле meta.total в ответе /categories.");
    }

    return payload.data;
  }

  async function loadInitialData(filters = {}) {
    const tasksPromise = getTasks(filters);
    const categoriesPromise = getCategories();

    const [tasksResult, categories] = await Promise.all([
      tasksPromise,
      categoriesPromise,
    ]);

    return {
      tasks: tasksResult.tasks,
      categories,
      meta: tasksResult.meta,
    };
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
  };
}
