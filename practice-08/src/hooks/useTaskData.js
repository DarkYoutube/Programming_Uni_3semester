import { useCallback, useEffect, useRef, useState } from 'react';

export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState({ tasks: [], categories: [], meta: { total: 0 } });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  const mountedRef = useRef(true);
  const mutationControllerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (mutationControllerRef.current) {
        mutationControllerRef.current.abort();
        mutationControllerRef.current = null;
      }
    };
  }, []);

  const { q = '', completed = '', priority = '', categoryId = '' } = filters;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    setStatus('loading');
    setError(null);

    async function load() {
      try {
        const result = await api.loadInitialData(
          { q, completed, priority, categoryId },
          { signal: controller.signal },
        );
        if (!active) return;

        setSnapshot({
          tasks: result.tasks,
          categories: result.categories,
          meta: result.meta,
        });
        setError(null);
        setStatus('ready');
      } catch (err) {
        if (!active) return;
        setError(err);
        setStatus('error');
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [api, q, completed, priority, categoryId, revision]);

  const refresh = useCallback(() => {
    setRevision((prev) => prev + 1);
  }, []);

  const mutate = useCallback(async (operation) => {
    if (!mountedRef.current || mutationControllerRef.current !== null) {
      return false;
    }

    const controller = new AbortController();
    mutationControllerRef.current = controller;
    setPending(true);
    setMutationError(null);

    try {
      await operation(controller.signal);
      if (!mountedRef.current) {
        return false;
      }
      setRevision((prev) => prev + 1);
      return true;
    } catch (err) {
      if (!mountedRef.current) {
        return false;
      }
      setMutationError(err);
      return false;
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
      }
      if (mountedRef.current) {
        setPending(false);
      }
    }
  }, []);

  const saveTask = useCallback(
    (id, value) =>
      mutate((signal) =>
        id === null || id === undefined
          ? api.createTask(value, { signal })
          : api.updateTask(id, value, { signal }),
      ),
    [api, mutate],
  );

  const toggleTask = useCallback(
    (task) => mutate((signal) => api.setTaskCompleted(task.id, !task.completed, { signal })),
    [api, mutate],
  );

  const deleteTask = useCallback(
    (id) => mutate((signal) => api.deleteTask(id, { signal })),
    [api, mutate],
  );

  const resetData = useCallback(
    () => mutate((signal) => api.resetDemoData({ signal })),
    [api, mutate],
  );

  return {
    snapshot,
    status,
    error,
    mutationError,
    pending,
    refresh,
    saveTask,
    toggleTask,
    deleteTask,
    resetData,
  };
}
