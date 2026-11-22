const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

export function validateTaskDraft(draft, categories) {
  const errors = {};
  const safeDraft = draft && typeof draft === "object" ? draft : {};
  const categoryList = Array.isArray(categories) ? categories : [];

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

  let parsedCategoryId = null;
  if (typeof safeDraft.categoryId === "number") {
    if (Number.isSafeInteger(safeDraft.categoryId) && safeDraft.categoryId > 0) {
      parsedCategoryId = safeDraft.categoryId;
    }
  } else if (typeof safeDraft.categoryId === "string") {
    const trimmedId = safeDraft.categoryId.trim();
    if (/^[1-9]\d*$/.test(trimmedId)) {
      const num = Number(trimmedId);
      if (Number.isSafeInteger(num)) {
        parsedCategoryId = num;
      }
    }
  }

  if (parsedCategoryId === null || !categoryList.some((category) => category.id === parsedCategoryId)) {
    errors.categoryId = "Выберите существующую категорию.";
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
