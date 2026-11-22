export const STORAGE_VERSION = 1;

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

function cloneTasks(tasks) {
  return tasks.map((task) => ({ ...task }));
}

function isValidTaskItem(item) {
  if (item === null || typeof item !== "object" || Array.isArray(item)) {
    return false;
  }

  const { id, title, completed, priority } = item;

  if (typeof id !== "number" || !Number.isInteger(id) || id < 1 || id > Number.MAX_SAFE_INTEGER) {
    return false;
  }

  if (typeof title !== "string") {
    return false;
  }
  const trimmedTitle = title.trim();
  if (trimmedTitle.length < 1 || trimmedTitle.length > 100) {
    return false;
  }

  if (typeof completed !== "boolean") {
    return false;
  }

  if (typeof priority !== "string" || !ALLOWED_PRIORITIES.has(priority)) {
    return false;
  }

  return true;
}

export function isValidTaskList(value) {
  if (!Array.isArray(value)) {
    return false;
  }

  const seenIds = new Set();
  for (const item of value) {
    if (!isValidTaskItem(item)) {
      return false;
    }
    if (seenIds.has(item.id)) {
      return false;
    }
    seenIds.add(item.id);
  }

  return true;
}

export function loadTasks(storage, key, fallbackTasks) {
  const safeFallback = Array.isArray(fallbackTasks) ? cloneTasks(fallbackTasks) : [];

  let raw;
  try {
    raw = storage.getItem(key);
  } catch (error) {
    return {
      ok: false,
      source: "fallback",
      tasks: safeFallback,
      error: `Не удалось прочитать данные из хранилища: ${error.message}`,
    };
  }

  if (raw === null || raw === undefined) {
    return {
      ok: true,
      source: "initial",
      tasks: safeFallback,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      source: "fallback",
      tasks: safeFallback,
      error: "Сохранённые данные повреждены (некорректный JSON). Загружен исходный набор.",
    };
  }

  if (
    parsed === null ||
    typeof parsed !== "object" ||
    parsed.version !== STORAGE_VERSION ||
    !isValidTaskList(parsed.tasks)
  ) {
    return {
      ok: false,
      source: "fallback",
      tasks: safeFallback,
      error: "Неверная версия или структура данных в хранилище. Загружен исходный набор.",
    };
  }

  return {
    ok: true,
    source: "storage",
    tasks: cloneTasks(parsed.tasks),
  };
}

export function saveTasks(storage, key, tasks) {
  if (!isValidTaskList(tasks)) {
    return {
      ok: false,
      error: "Невозможно сохранить некорректный список задач.",
    };
  }

  try {
    const payload = JSON.stringify({
      version: STORAGE_VERSION,
      tasks,
    });
    storage.setItem(key, payload);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: `Ошибка записи в localStorage: ${error.message}`,
    };
  }
}

export function removeSavedTasks(storage, key) {
  try {
    storage.removeItem(key);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: `Ошибка удаления из localStorage: ${error.message}`,
    };
  }
}
