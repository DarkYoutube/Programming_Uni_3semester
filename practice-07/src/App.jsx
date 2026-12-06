import { useState, createElement as h } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import {
  selectTasks,
  getTaskStats,
  addTask,
  updateTask,
  toggleTask,
  removeTask,
} from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map((task) => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = editingId === null ? null : tasks.find((t) => t.id === editingId) ?? null;

  const handleSave = (value) => {
    if (editingId === null) {
      setTasks((previous) => {
        const nextId = previous.length === 0 ? 1 : Math.max(...previous.map((t) => t.id)) + 1;
        return addTask(previous, value, nextId);
      });
      setStatusMessage('Задача добавлена.');
      return true;
    }

    if (!tasks.some((t) => t.id === editingId)) {
      return false;
    }

    setTasks((previous) => updateTask(previous, editingId, value));
    setEditingId(null);
    setStatusMessage('Изменения сохранены.');
    return true;
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setStatusMessage('Редактирование отменено.');
  };

  const handleToggle = (id) => {
    setTasks((previous) => toggleTask(previous, id));
    setStatusMessage('Статус задачи обновлён.');
  };

  const handleEdit = (id) => {
    setEditingId(id);
    setStatusMessage('');
  };

  const handleDelete = (id) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;

    const confirmed = window.confirm(`Удалить задачу «${target.title}»?`);
    if (!confirmed) return;

    setTasks((previous) => removeTask(previous, id));
    if (editingId === id) {
      setEditingId(null);
    }
    setStatusMessage('Задача удалена.');
  };

  return h(
    'main',
    null,
    h('h1', null, 'Задачи на React'),
    h('p', null, 'ПР7: данные в памяти. Обновление страницы восстанавливает исходный набор.'),
    statusMessage ? h('p', { role: 'status' }, statusMessage) : null,
    h(TaskStats, { stats }),
    h(TaskFilters, { filters, categories, onChange: setFilters }),
    h(TaskForm, {
      key: editingId ?? 'new',
      categories,
      initialTask: editingTask,
      onSave: handleSave,
      onCancel: handleCancelEdit,
    }),
    h(TaskList, {
      tasks: visibleTasks,
      categories,
      onToggle: handleToggle,
      onEdit: handleEdit,
      onDelete: handleDelete,
    })
  );
}
