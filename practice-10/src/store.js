import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';

const noFilters = { completed: null, priority: null, categoryId: null, q: '' };

export function createStore() {
  let tasks;
  let nextId;
  const categories = seedCategories.map(item => ({ ...item }));

  function reset() {
    tasks = seedTasks.map(item => ({ ...item }));
    nextId = Math.max(0, ...tasks.map(item => item.id)) + 1;
    return { reset: true, total: tasks.length };
  }

  reset();

  return {
    listTasks: (filters = noFilters) => selectTasks(tasks, filters).map(item => ({ ...item })),
    getTask: id => {
      const task = findTask(tasks, id);
      return task ? { ...task } : null;
    },
    listCategories: () => categories.map(item => ({ ...item })),
    reset,

    createTask(value) {
      // Собираем новую задачу: id и completed задаёт сам сервер
      const newTask = {
        id: nextId,
        title: value.title,
        completed: false,
        priority: value.priority,
        categoryId: value.categoryId,
      };
      nextId += 1; // Увеличиваем счётчик для следующей задачи
      tasks.push(newTask);
      return { ...newTask }; // Возвращаем копию
    },

    updateTask(id, changes) {
      // Ищем индекс задачи в массиве
      const index = tasks.findIndex(item => item.id === id);
      if (index === -1) return null; // Если задачу уже удалили — возвращаем null

      // Объединяем старую задачу с новыми полями, жёстко сохраняя исходный id
      const updatedTask = {
        ...tasks[index],
        ...changes,
        id,
      };
      tasks[index] = updatedTask;
      return { ...updatedTask }; // Возвращаем копию
    },

    deleteTask(id) {
      const index = tasks.findIndex(item => item.id === id);
      if (index === -1) return false; // Задачи нет — возвращаем false

      tasks.splice(index, 1); // Удаляем 1 элемент по найденному индексу
      return true; // Счётчик nextId при удалении НЕ трогаем
    },
  };
}
