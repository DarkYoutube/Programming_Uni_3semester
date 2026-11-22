const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

function parsePositiveSafeInteger(rawValue) {
  if (typeof rawValue === "number") {
    if (Number.isInteger(rawValue) && rawValue >= 1 && rawValue <= Number.MAX_SAFE_INTEGER) {
      return rawValue;
    }
    return null;
  }

  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) {
      return null;
    }
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed) && parsed >= 1) {
      return parsed;
    }
  }

  return null;
}

export function validateTaskDraft(draft, tasks, editingId = null) {
  const errors = {};
  const safeDraft = draft && typeof draft === "object" ? draft : {};
  const taskList = Array.isArray(tasks) ? tasks : [];

  let resolvedId = null;

  if (editingId !== null && editingId !== undefined) {
    const parsedEditId = parsePositiveSafeInteger(editingId);
    if (parsedEditId === null || !taskList.some((task) => task.id === parsedEditId)) {
      errors.id = "Редактируемая задача не найдена в списке.";
    } else {
      resolvedId = parsedEditId;
    }
  } else {
    const parsedId = parsePositiveSafeInteger(safeDraft.id);
    if (parsedId === null) {
      errors.id = "Введите целое положительное число от 1.";
    } else if (taskList.some((task) => task.id === parsedId)) {
      errors.id = `Задача с идентификатором ${parsedId} уже существует.`;
    } else {
      resolvedId = parsedId;
    }
  }

  const rawTitle = typeof safeDraft.title === "string" ? safeDraft.title : "";
  const normalizedTitle = rawTitle.trim();
  if (normalizedTitle.length === 0) {
    errors.title = "Название не должно быть пустым или состоять только из пробелов.";
  } else if (normalizedTitle.length > 100) {
    errors.title = "Название не должно превышать 100 символов.";
  }

  const rawPriority = safeDraft.priority;
  if (typeof rawPriority !== "string" || !ALLOWED_PRIORITIES.has(rawPriority)) {
    errors.priority = "Выберите корректный приоритет (низкий, средний или высокий).";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      id: resolvedId,
      title: normalizedTitle,
      priority: rawPriority,
    },
  };
}
