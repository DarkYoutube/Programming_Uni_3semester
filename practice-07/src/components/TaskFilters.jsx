export default function TaskFilters({ filters, categories, onChange }) {
  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    onChange({
      ...filters,
      [name]: value,
    });
  };

  const handleReset = () => {
    onChange({
      q: '',
      completed: '',
      priority: '',
      categoryId: '',
    });
  };

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>

      <label htmlFor="filter-q">Поиск по названию</label>
      <input
        id="filter-q"
        name="q"
        type="search"
        value={filters.q}
        onChange={handleFieldChange}
        placeholder="Введите фрагмент названия"
      />

      <label htmlFor="filter-completed">Статус</label>
      <select id="filter-completed" name="completed" value={filters.completed} onChange={handleFieldChange}>
        <option value="">Все</option>
        <option value="false">В работе</option>
        <option value="true">Выполненные</option>
      </select>

      <label htmlFor="filter-priority">Приоритет</label>
      <select id="filter-priority" name="priority" value={filters.priority} onChange={handleFieldChange}>
        <option value="">Все</option>
        <option value="low">Низкий</option>
        <option value="medium">Средний</option>
        <option value="high">Высокий</option>
      </select>

      <label htmlFor="filter-category">Категория</label>
      <select id="filter-category" name="categoryId" value={filters.categoryId} onChange={handleFieldChange}>
        <option value="">Все</option>
        {categories.map((category) => (
          <option key={category.id} value={String(category.id)}>
            {category.name}
          </option>
        ))}
      </select>

      <div>
        <button type="button" onClick={handleReset}>
          Сбросить фильтры
        </button>
      </div>
    </section>
  );
}
