-- Q1: все задачи с названием категории через JOIN; сортировка по id задачи
SELECT
  t.id,
  t.title,
  t.completed,
  t.priority,
  t.category_id,
  c.name AS category_name
FROM public.tasks t
JOIN public.categories c ON c.id = t.category_id
ORDER BY t.id;

-- Q2: невыполненные задачи высокого приоритета в категории 2
SELECT
  id,
  title,
  completed,
  priority,
  category_id
FROM public.tasks
WHERE completed = false
  AND priority = 'high'
  AND category_id = 2
ORDER BY id;

-- Q3: поиск ПРОВЕР в названии без учёта регистра
SELECT
  id,
  title,
  completed,
  priority,
  category_id
FROM public.tasks
WHERE title ILIKE '%ПРОВЕР%'
ORDER BY id;

-- Q4: для каждой категории число задач, включая категории без задач
SELECT
  c.id,
  c.name,
  count(t.id) AS total_tasks
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q5: число выполненных и невыполненных задач в каждой категории
SELECT
  c.id,
  c.name,
  count(t.id) FILTER (WHERE t.completed = true) AS completed_tasks,
  count(t.id) FILTER (WHERE t.completed = false) AS active_tasks
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q6: категории, имеющие не менее четырёх задач, через HAVING
SELECT
  c.id,
  c.name,
  count(t.id) AS total_tasks
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
HAVING count(t.id) >= 4
ORDER BY c.id;

-- Q7: задача id 4 с именами полей API; category_id как "categoryId"
SELECT
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"
FROM public.tasks
WHERE id = 4
ORDER BY id;
