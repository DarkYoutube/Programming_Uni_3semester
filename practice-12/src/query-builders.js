import { ApiError } from './errors.js';

export const taskColumns = [
  'id,',
  'title,',
  'completed,',
  'priority,',
  'category_id AS "categoryId"',
].join('\n  ');

export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function buildListTasksQuery(filters = {}) {
  const conditions = [];
  const values = [];

  if (filters.completed !== null && filters.completed !== undefined) {
    values.push(filters.completed);
    conditions.push('completed = $' + values.length);
  }

  if (filters.priority !== null && filters.priority !== undefined) {
    values.push(filters.priority);
    conditions.push('priority = $' + values.length);
  }

  if (filters.categoryId !== null && filters.categoryId !== undefined) {
    values.push(filters.categoryId);
    conditions.push('category_id = $' + values.length);
  }

  if (typeof filters.q === 'string' && filters.q.length > 0) {
    values.push('%' + escapeLikePattern(filters.q) + '%');
    conditions.push("title ILIKE $" + values.length + " ESCAPE '\\'");
  }

  const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

  const text = [
    'SELECT',
    '  ' + taskColumns,
    'FROM public.tasks',
    whereClause,
    'ORDER BY id',
  ]
    .filter(Boolean)
    .join('\n');

  return { text, values };
}

export function buildUpdateTaskQuery(id, changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Не переданы поля для обновления.');
  }

  const allowedMap = new Map([
    ['title', 'title'],
    ['completed', 'completed'],
    ['priority', 'priority'],
    ['categoryId', 'category_id'],
  ]);

  for (const key of Object.keys(changes)) {
    if (!allowedMap.has(key)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Неизвестное поле для обновления: ' + key + '.');
    }
  }

  const setClauses = [];
  const values = [];

  for (const [jsonKey, dbColumn] of allowedMap) {
    if (Object.hasOwn(changes, jsonKey)) {
      values.push(changes[jsonKey]);
      setClauses.push(dbColumn + ' = $' + values.length);
    }
  }

  if (setClauses.length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Нужно передать хотя бы одно изменяемое поле.');
  }

  values.push(id);
  const text = [
    'UPDATE public.tasks',
    'SET ' + setClauses.join(', '),
    'WHERE id = $' + values.length,
    'RETURNING',
    '  ' + taskColumns,
  ].join('\n');

  return { text, values };
}
