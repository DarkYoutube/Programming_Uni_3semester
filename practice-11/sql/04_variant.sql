-- Вариант 5: категории с двумя и более выполненными задачами, через HAVING
SELECT
  c.id,
  c.name,
  count(t.id) AS completed_tasks
FROM public.categories c
JOIN public.tasks t ON t.category_id = c.id
WHERE t.completed = true
GROUP BY c.id, c.name
HAVING count(t.id) >= 2
ORDER BY c.id;
