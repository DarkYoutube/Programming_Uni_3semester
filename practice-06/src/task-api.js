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

export function isTask(value) {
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

export function isCategory(value) {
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

function signalOption(options) {
  return options?.signal ? { signal: options.signal } : {};
}

export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("Требуется клиент с методом requestJson.");
  }

  async function getTasks(filters = {}, options = {}) {
    const query = normalizeTaskFilters(filters);
    const requestOptions = {
      ...(Object.keys(query).length > 0 ? { query } : {}),
      ...signalOption(options),
    };

    const payload = await client.requestJson(
      "/tasks",
      Object.keys(requestOptions).length > 0 ? requestOptions : undefined,
    );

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

  async function getTaskById(id, options = {}) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id задачи должен быть положительным целым числом.");
    }

    const opt = signalOption(options);
    const payload = await client.requestJson(
      `/tasks/${id}`,
      Object.keys(opt).length > 0 ? opt : undefined,
    );

    if (!isPlainObject(payload) || !isTask(payload.data) || payload.data.id !== id) {
      throw invalidResponse("Ответ /tasks/:id не соответствует контракту задачи.");
    }

    return payload.data;
  }

  async function getCategories(options = {}) {
    const opt = signalOption(options);
    const payload = await client.requestJson(
      "/categories",
      Object.keys(opt).length > 0 ? opt : undefined,
    );

    if (!isPlainObject(payload)) {
      throw invalidResponse("Ответ /categories должен быть объектом.");
    }

    validateUniqueCollection(payload.data, isCategory, "categories");

    if (!isPlainObject(payload.meta) || payload.meta.total !== payload.data.length) {
      throw invalidResponse("Некорректное поле meta.total в ответе /categories.");
    }

    return payload.data;
  }

  async function loadInitialData(filters = {}, options = {}) {
    const [tasksResult, categories] = await Promise.all([
      getTasks(filters, options),
      getCategories(options),
    ]);

    return {
      tasks: tasksResult.tasks,
      categories,
      meta: tasksResult.meta,
    };
  }

  async function createTask(draft, options = {}) {
    if (!isPlainObject(draft)) {
      throw new TypeError("Черновик задачи должен быть объектом.");
    }

    const payload = await client.requestJson("/tasks", {
      method: "POST",
      body: {
        title: draft.title,
        priority: draft.priority,
        categoryId: draft.categoryId,
      },
      ...signalOption(options),
    });

    if (!isPlainObject(payload) || !isTask(payload.data)) {
      throw invalidResponse("Сервер вернул некорректную задачу после создания.");
    }

    return payload.data;
  }

  async function updateTask(id, changes, options = {}) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id задачи должен быть положительным целым числом.");
    }
    if (!isPlainObject(changes) || Object.keys(changes).length === 0) {
      throw new TypeError("Изменения должны быть непустым объектом.");
    }

    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "PATCH",
      body: changes,
      ...signalOption(options),
    });

    if (!isPlainObject(payload) || !isTask(payload.data) || payload.data.id !== id) {
      throw invalidResponse("Сервер вернул некорректную задачу после обновления.");
    }

    return payload.data;
  }

  async function setTaskCompleted(id, completed, options = {}) {
    if (typeof completed !== "boolean") {
      throw new TypeError("completed должен быть логическим значением.");
    }
    return updateTask(id, { completed }, options);
  }

  async function deleteTask(id, options = {}) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id задачи должен быть положительным целым числом.");
    }

    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "DELETE",
      ...signalOption(options),
    });

    if (payload !== null) {
      throw invalidResponse("Ожидался пустой ответ 204 при удалении задачи.");
    }

    return null;
  }

  async function resetDemoData(options = {}) {
    const payload = await client.requestJson("/debug/reset", {
      method: "POST",
      ...signalOption(options),
    });

    if (
      !isPlainObject(payload)
      || !isPlainObject(payload.data)
      || payload.data.reset !== true
      || !Number.isSafeInteger(payload.data.total)
    ) {
      throw invalidResponse("Некорректный ответ сервера при сбросе данных.");
    }

    return payload.data;
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
    createTask,
    updateTask,
    setTaskCompleted,
    deleteTask,
    resetDemoData,
  };
}
