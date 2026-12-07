import { useCallback, useEffect, useState } from "react";
import { taskService } from "../services/taskService";
import { extractApiError } from "../utils/dateUtils";

export function useTasks(initialFilters = {}) {
  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    priority: "",
    overdue_only: false,
    sort_by: "created_at",
    sort_order: "desc",
    ...initialFilters,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchTasks = useCallback(async (activeFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const data = await taskService.listTasks(activeFilters);
      setTasks(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(extractApiError(err, "Failed to load tasks."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchTasks(filters);
  }, [fetchTasks, filters]);

  const createTask = async (payload) => {
    const created = await taskService.createTask(payload);
    await fetchTasks(filters);
    return created;
  };

  const updateTask = async (taskId, payload) => {
    const updated = await taskService.updateTask(taskId, payload);
    await fetchTasks(filters);
    return updated;
  };

  const completeTask = async (taskId) => {
    const completed = await taskService.completeTask(taskId);
    await fetchTasks(filters);
    return completed;
  };

  const deleteTask = async (taskId) => {
    await taskService.deleteTask(taskId);
    await fetchTasks(filters);
  };

  return {
    tasks,
    total,
    filters,
    setFilters,
    loading,
    error,
    refresh: () => fetchTasks(filters),
    createTask,
    updateTask,
    completeTask,
    deleteTask,
  };
}
