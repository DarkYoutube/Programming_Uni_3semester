const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

function isValidId(id) {
  return typeof id === "number" && Number.isInteger(id) && id >= 1 && id <= Number.MAX_SAFE_INTEGER;
}

function normalizeTitle(title) {
  if (typeof title !== "string") {
    return null;
  }
  const trimmed = title.trim();
  if (trimmed.length < 1 || trimmed.length > 100) {
    return null;
  }
  return trimmed;
}

function isValidPriority(priority) {
  return typeof priority === "string" && ALLOWED_PRIORITIES.has(priority);
}

export function createTask(id, title, priority = "medium") {
  if (!isValidId(id)) {
    return { ok: false, error: "Идентификатор должен быть целым положительным числом." };
  }

  const normalizedTitle = normalizeTitle(title);
  if (normalizedTitle === null) {
    return { ok: false, error: "Название должно содержать от 1 до 100 символов." };
  }

  if (!isValidPriority(priority)) {
    return { ok: false, error: "Недопустимый приоритет задачи." };
  }

  return {
    ok: true,
    task: {
      id,
      title: normalizedTitle,
      completed: false,
      priority,
    },
  };
}

export function findTaskById(tasks, id) {
  if (!Array.isArray(tasks) || !isValidId(id)) {
    return undefined;
  }
  return tasks.find((task) => task.id === id);
}

export function getPendingTasks(tasks) {
  if (!Array.isArray(tasks)) {
    return [];
  }
  return tasks.filter((task) => !task.completed);
}

export function getTaskTitles(tasks) {
  if (!Array.isArray(tasks)) {
    return [];
  }
  return tasks.map((task) => task.title);
}

export function getTaskStats(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return { total: 0, completed: 0, pending: 0, progress: 0 };
  }

  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const pending = total - completed;
  const progress = (completed / total) * 100;

  return { total, completed, pending, progress };
}

export function addTask(tasks, id, title, priority = "medium") {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (findTaskById(tasks, id) !== undefined) {
    return { ok: false, error: `Задача с id ${id} уже существует.` };
  }

  const created = createTask(id, title, priority);
  if (!created.ok) {
    return created;
  }

  return {
    ok: true,
    tasks: [...tasks, created.task],
  };
}

export function setTaskCompleted(tasks, id, completed) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (typeof completed !== "boolean") {
    return { ok: false, error: "Статус выполнения должен быть логическим значением." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный идентификатор задачи." };
  }

  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    return { ok: false, error: `Задача с id ${id} не найдена.` };
  }

  const nextTasks = tasks.map((task, idx) =>
    idx === index ? { ...task, completed } : task,
  );

  return {
    ok: true,
    tasks: nextTasks,
  };
}

export function renameTask(tasks, id, title) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный идентификатор задачи." };
  }

  const normalizedTitle = normalizeTitle(title);
  if (normalizedTitle === null) {
    return { ok: false, error: "Название должно содержать от 1 до 100 символов." };
  }

  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    return { ok: false, error: `Задача с id ${id} не найдена.` };
  }

  const nextTasks = tasks.map((task, idx) =>
    idx === index ? { ...task, title: normalizedTitle } : task,
  );

  return {
    ok: true,
    tasks: nextTasks,
  };
}

export function removeTask(tasks, id) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный идентификатор задачи." };
  }

  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    return { ok: false, error: `Задача с id ${id} не найдена.` };
  }

  return {
    ok: true,
    tasks: tasks.filter((task) => task.id !== id),
  };
}

export function updateTask(tasks, id, title, priority) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный идентификатор задачи." };
  }

  const normalizedTitle = normalizeTitle(title);
  if (normalizedTitle === null) {
    return { ok: false, error: "Название должно содержать от 1 до 100 символов." };
  }

  if (!isValidPriority(priority)) {
    return { ok: false, error: "Недопустимый приоритет задачи." };
  }

  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    return { ok: false, error: `Задача с id ${id} не найдена.` };
  }

  const nextTasks = tasks.map((task, idx) =>
    idx === index ? { ...task, title: normalizedTitle, priority } : task,
  );

  return {
    ok: true,
    tasks: nextTasks,
  };
}
