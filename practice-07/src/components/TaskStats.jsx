export default function TaskStats({ stats }) {
  const safeStats = stats ?? { total: 0, completed: 0, active: 0 };

  return (
    <section aria-label="Статистика">
      <h2>Статистика</h2>
      <p>
        Всего: <strong>{safeStats.total}</strong> · Выполнено: <strong>{safeStats.completed}</strong> · В работе:{' '}
        <strong>{safeStats.active}</strong>
      </p>
    </section>
  );
}
