import { useState, createElement as h } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const isEditing = initialTask !== null;
  const defaultCategoryId = categories.length > 0 ? String(categories[0].id) : '';

  const [draft, setDraft] = useState(() =>
    initialTask
      ? {
          title: initialTask.title,
          priority: initialTask.priority,
          categoryId: String(initialTask.categoryId),
        }
      : {
          title: '',
          priority: 'medium',
          categoryId: defaultCategoryId,
        }
  );

  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;
    setDraft((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (saveError) setSaveError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setSaveError('');

    const validation = validateTaskDraft(draft, categories);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    const saved = onSave(validation.value);
    if (!saved) {
      setSaveError('Не удалось сохранить задачу. Возможно, она уже была удалена.');
      return;
    }

    if (!isEditing) {
      setDraft({
        title: '',
        priority: 'medium',
        categoryId: defaultCategoryId,
      });
    }
  };

  return h(
    'section',
    { 'aria-label': 'Форма задачи' },
    h('h2', null, isEditing ? `Редактирование задачи #${initialTask.id}` : 'Новая задача'),
    saveError ? h('p', { role: 'alert', className: 'error' }, saveError) : null,
    h(
      'form',
      { onSubmit: handleSubmit, noValidate: true },
      h('label', { htmlFor: 'task-title' }, 'Название'),
      h('input', {
        id: 'task-title',
        name: 'title',
        type: 'text',
        value: draft.title,
        onChange: handleChange,
        'aria-invalid': Boolean(errors.title),
        'aria-describedby': errors.title ? 'error-title' : undefined,
      }),
      errors.title ? h('p', { id: 'error-title', className: 'error' }, errors.title) : null,

      h('label', { htmlFor: 'task-priority' }, 'Приоритет'),
      h(
        'select',
        {
          id: 'task-priority',
          name: 'priority',
          value: draft.priority,
          onChange: handleChange,
          'aria-invalid': Boolean(errors.priority),
          'aria-describedby': errors.priority ? 'error-priority' : undefined,
        },
        h('option', { value: 'low' }, 'Низкий'),
        h('option', { value: 'medium' }, 'Средний'),
        h('option', { value: 'high' }, 'Высокий')
      ),
      errors.priority ? h('p', { id: 'error-priority', className: 'error' }, errors.priority) : null,

      h('label', { htmlFor: 'task-category' }, 'Категория'),
      h(
        'select',
        {
          id: 'task-category',
          name: 'categoryId',
          value: draft.categoryId,
          onChange: handleChange,
          'aria-invalid': Boolean(errors.categoryId),
          'aria-describedby': errors.categoryId ? 'error-category' : undefined,
        },
        categories.map((cat) => h('option', { key: cat.id, value: String(cat.id) }, cat.name))
      ),
      errors.categoryId ? h('p', { id: 'error-category', className: 'error' }, errors.categoryId) : null,

      h(
        'div',
        null,
        h('button', { type: 'submit' }, isEditing ? 'Сохранить изменения' : 'Добавить задачу'),
        isEditing
          ? h('button', { type: 'button', onClick: onCancel }, 'Отмена')
          : null
      )
    )
  );
}
