import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

const REQUIRED_API_METHODS = [
  "loadInitialData",
  "getTasks",
  "createTask",
  "updateTask",
  "setTaskCompleted",
  "deleteTask",
  "resetDemoData",
];

const REQUIRED_VIEW_METHODS = [
  "setListState",
  "setTasks",
  "setCategories",
  "setTotal",
  "setFormTask",
  "showFormErrors",
  "setMutationPending",
  "notify",
];

export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  if (!api || typeof api !== "object" || REQUIRED_API_METHODS.some((m) => typeof api[m] !== "function")) {
    throw new TypeError("Передан некорректный объект api.");
  }

  if (!view || typeof view !== "object" || REQUIRED_VIEW_METHODS.some((m) => typeof view[m] !== "function")) {
    throw new TypeError("Передан некорректный объект view.");
  }

  let currentTasks = [];
  let currentCategories = [];
  let categoriesLoaded = false;
  let currentFilters = {};
  let editingId = null;
  let activeLoadController = null;
  let loadSequence = 0;

  async function loadData({ includeCategories = !categoriesLoaded } = {}) {
    if (activeLoadController) {
      activeLoadController.abort();
    }

    const controller = new AbortController();
    activeLoadController = controller;
    loadSequence += 1;
    const sequence = loadSequence;

    view.setListState("loading");

    try {
      if (includeCategories) {
        const result = await api.loadInitialData(currentFilters, { signal: controller.signal });
        if (sequence !== loadSequence) return;

        currentTasks = result.tasks;
        currentCategories = result.categories;
        categoriesLoaded = true;
        view.setCategories(currentCategories);
        view.setTasks(currentTasks, currentCategories);
        view.setTotal(result.meta?.total ?? currentTasks.length);
        view.setListState(currentTasks.length > 0 ? "ready" : "empty");
      } else {
        const result = await api.getTasks(currentFilters, { signal: controller.signal });
        if (sequence !== loadSequence) return;

        currentTasks = result.tasks;
        view.setTasks(currentTasks, currentCategories);
        view.setTotal(result.meta?.total ?? currentTasks.length);
        view.setListState(currentTasks.length > 0 ? "ready" : "empty");
      }
    } catch (error) {
      if (sequence !== loadSequence) return;
      if (error instanceof ApiError && error.kind === "aborted") {
        return;
      }
      view.setListState("error", messageForError(error));
    } finally {
      if (activeLoadController === controller) {
        activeLoadController = null;
      }
    }
  }

  function resetEditor() {
    editingId = null;
    view.setFormTask(null);
    view.showFormErrors({});
  }

  async function runMutation(action, successMessage, { onSuccess } = {}) {
    view.setMutationPending(true);
    try {
      await action();
      if (onSuccess) onSuccess();
      view.notify(successMessage, "success");
      await loadData({ includeCategories: false });
    } catch (error) {
      if (error instanceof ApiError && error.kind === "http" && error.status === 400 && error.details) {
        view.showFormErrors(error.details);
      }
      view.notify(messageForError(error), "error");
    } finally {
      view.setMutationPending(false);
    }
  }

  async function start(filters = {}) {
    currentFilters = { ...filters };
    resetEditor();
    await loadData({ includeCategories: true });
  }

  async function applyFilters(filters = {}) {
    currentFilters = { ...filters };
    await loadData({ includeCategories: !categoriesLoaded });
  }

  async function refresh() {
    await loadData({ includeCategories: !categoriesLoaded });
  }

    async function submit(draft) {
    view.showFormErrors({});
    const validation = validateDraft(draft, currentCategories);
    if (!validation.valid) {
      view.showFormErrors(validation.errors);
      return;
    }

    const isEditing = editingId !== null;
    const targetId = editingId;

    await runMutation(
      () => (isEditing
        ? api.updateTask(targetId, validation.value)
        : api.createTask(validation.value)),
      isEditing ? `Задача № ${targetId} обновлена.` : "Задача добавлена.",
      { onSuccess: resetEditor },
    );
  }


  function beginEdit(id) {
    const task = currentTasks.find((item) => item.id === id);
    if (!task) {
      view.notify("Задача не найдена в текущем списке.", "error");
      return;
    }
    editingId = task.id;
    view.showFormErrors({});
    view.setFormTask(task);
  }

  function cancelEdit() {
    resetEditor();
    view.notify("");
  }

  async function toggleTask(id) {
    const task = currentTasks.find((item) => item.id === id);
    if (!task) {
      view.notify("Задача не найдена в текущем списке.", "error");
      return;
    }

    await runMutation(
      () => api.setTaskCompleted(id, !task.completed),
      "Статус задачи обновлён.",
    );
  }

  async function deleteTask(id) {
    await runMutation(
      () => api.deleteTask(id),
      "Задача удалена.",
      {
        onSuccess() {
          if (editingId === id) {
            resetEditor();
          }
        },
      },
    );
  }

  async function resetData() {
    await runMutation(
      () => api.resetDemoData(),
      "Учебные данные восстановлены.",
      { onSuccess: resetEditor },
    );
  }

  function destroy() {
    if (activeLoadController) {
      activeLoadController.abort();
      activeLoadController = null;
    }
  }

  return {
    start,
    applyFilters,
    refresh,
    submit,
    beginEdit,
    cancelEdit,
    toggleTask,
    deleteTask,
    resetData,
    destroy,
  };
}
