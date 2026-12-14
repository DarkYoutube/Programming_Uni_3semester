import { ApiError } from './errors.js';
import { jsonBody } from './json-body.js';
import { requireTask } from './task-resource.js';
import { validateTaskInput } from './task-validation.js';

export function registerWriteRoutes(router, store) {
  // Создание задачи
  router.post('/tasks', ...jsonBody, (req, res) => {
    // Собираем Set из актуальных id категорий
    const categoryIds = new Set(store.listCategories().map(cat => cat.id));
    // Проверяем тело запроса
    const cleanData = validateTaskInput(req.body, { partial: false, categoryIds });
    // Сохраняем в хранилище
    const task = store.createTask(cleanData);

    // Отправляем статус 201, заголовок Location и созданную задачу
    res.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
  });

  // Частичное обновление задачи
  router.patch('/tasks/:id', requireTask(store), ...jsonBody, (req, res) => {
    const categoryIds = new Set(store.listCategories().map(cat => cat.id));
    // Проверяем тело в режиме partial: true
    const changes = validateTaskInput(req.body, { partial: true, categoryIds });
    // Обновляем задачу по id (который проверил middleware requireTask)
    const updated = store.updateTask(req.task.id, changes);

    // Повторная проверка: задачу могли удалить, пока сервер читал тело запроса
    if (!updated) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id: req.task.id });
    }

    res.status(200).json({ data: updated });
  });

  // Удаление задачи
  router.delete('/tasks/:id', requireTask(store), (req, res) => {
    const deleted = store.deleteTask(req.task.id);

    if (!deleted) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id: req.task.id });
    }

    // Статус 204 обязательно отправляется без тела
    res.status(204).end();
  });
}
