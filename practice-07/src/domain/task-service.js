const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high']);

function parsePositiveIntegerId(rawValue) {
  if (typeof rawValue === 'number') {
    return Number.isSafeInteger(rawValue) && rawValue > 0 ? rawValue : null;
  }
  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) {
      return null;
    }
    const num = Number(trimmed);
    return Number.isSafeInteger(num) ? num : null;
  }
  return null;
}

export function validateTaskDraft(draft, categories) {
  const errors = {};
  const safeDraft = draft && typeof draft === 'object' ? draft : {};
  const categoryList = Array.isArray(categories) ? categories : [];

  const rawTitle = safeDraft.title;
  const normalizedTitle = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  if (typeof rawTitle !== 'string' || normalizedTitle.length === 0) {
    errors.title = 'Название не должно быть пустым или состоять только из пробелов.';
  } else if (normalizedTitle.length > 100) {
    errors.title = 'Название не должно превышать 100 символов.';
  }

  const rawPriority = safeDraft.priority;
  if (typeof rawPriority !== 'string' || !ALLOWED_PRIORITIES.has(rawPriority)) {
    errors.priority = 'Выберите корректный приоритет (низкий, средний или высокий).';
  }

  const parsedCategoryId = parsePositiveIntegerId(safeDraft.categoryId);
  if (parsedCategoryId === null || !categoryList.some((cat) => cat.id === parsedCategoryId)) {
    errors.categoryId = 'Выберите существующую категорию.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      valid: false,
      value: null,
      errors,
    };
  }

  return {
    valid: true,
    value: {
      title: normalizedTitle,
      priority: rawPriority,
      categoryId: parsedCategoryId,
    },
    errors: {},
  };
}

export function selectTasks(tasks, filters = {}) {
  if (!Array.isArray(tasks)) {
    return [];
  }

  const normalizedQuery = typeof filters.q === 'string' ? filters.q.trim().toLowerCase() : '';
  const completedFilter = filters.completed ?? '';
  const priorityFilter = filters.priority ?? '';
  const categoryFilter = filters.categoryId ?? '';

  return tasks.filter((task) => {
    if (normalizedQuery !== '' && !task.title.toLowerCase().includes(normalizedQuery)) {
      return false;
    }

    if (completedFilter === 'true' && task.completed !== true) {
      return false;
    }
    if (completedFilter === 'false' && task.completed !== false) {
      return false;
    }

    if (priorityFilter !== '' && task.priority !== priorityFilter) {
      return false;
    }

    if (categoryFilter !== '' && String(task.categoryId) !== String(categoryFilter)) {
      return false;
    }

    return true;
  });
}

export function getTaskStats(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return { total: 0, completed: 0, active: 0 };
  }

  let completed = 0;
  for (const task of tasks) {
    if (task.completed) {
      completed += 1;
    }
  }

  const total = tasks.length;
  return {
    total,
    completed,
    active: total - completed,
  };
}

export function addTask(tasks, value, id) {
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) {
    throw new TypeError('Идентификатор задачи должен быть положительным целым числом.');
  }

  if (tasks.some((task) => task.id === id)) {
    throw new Error(`Задача с id ${id} уже существует.`);
  }

  const newTask = {
    id,
    title: value.title,
    completed: false,
    priority: value.priority,
    categoryId: value.categoryId,
  };

  return [...tasks, newTask];
}

export function updateTask(tasks, id, value) {
  if (!tasks.some((task) => task.id === id)) {
    return tasks;
  }

  return tasks.map((task) =>
    task.id === id
      ? {
          ...task,
          title: value.title,
          priority: value.priority,
          categoryId: value.categoryId,
        }
      : task,
  );
}

export function toggleTask(tasks, id) {
  if (!tasks.some((task) => task.id === id)) {
    return tasks;
  }

  return tasks.map((task) =>
    task.id === id ? { ...task, completed: !task.completed } : task,
  );
}

export function removeTask(tasks, id) {
  if (!tasks.some((task) => task.id === id)) {
    return tasks;
  }

  return tasks.filter((task) => task.id !== id);
}
