import { useEffect, useState } from "react";
import { CheckSquare, Loader2, Plus, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import TaskModal from "../components/TaskModal";
import TaskTable from "../components/TaskTable";
import { useTasks } from "../hooks/useTasks";
import { extractApiError } from "../utils/dateUtils";

export default function TasksPage() {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") || "";
  const initialStatus = searchParams.get("status") || "";
  const initialPriority = searchParams.get("priority") || "";
  const initialOverdue = searchParams.get("overdue_only") === "true";

  const {
    tasks,
    total,
    filters,
    setFilters,
    loading,
    error,
    createTask,
    updateTask,
    completeTask,
    deleteTask,
  } = useTasks({
    search: initialSearch,
    status: initialStatus,
    priority: initialPriority,
    overdue_only: initialOverdue,
  });

  useEffect(() => {
    const q = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const priority = searchParams.get("priority") || "";
    const overdue = searchParams.get("overdue_only") === "true";
    setFilters((prev) => {
      if (
        prev.search === q &&
        prev.status === status &&
        prev.priority === priority &&
        prev.overdue_only === overdue
      ) {
        return prev;
      }
      return {
        ...prev,
        search: q,
        status,
        priority,
        overdue_only: overdue,
      };
    });
  }, [searchParams, setFilters]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [taskToDelete, setTaskToDelete] = useState(null);

  const openCreateModal = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleSaveTask = async (payload) => {
    if (editingTask) {
      await updateTask(editingTask.id, payload);
    } else {
      await createTask(payload);
    }
  };

  const handleComplete = async (taskId) => {
    setBusyTaskId(taskId);
    setActionError("");
    try {
      await completeTask(taskId);
    } catch (err) {
      setActionError(extractApiError(err, "Failed to mark item complete."));
    } finally {
      setBusyTaskId(null);
    }
  };

  const confirmDelete = async () => {
    if (!taskToDelete) return;
    setBusyTaskId(taskToDelete.id);
    setActionError("");
    try {
      await deleteTask(taskToDelete.id);
      setTaskToDelete(null);
    } catch (err) {
      setActionError(extractApiError(err, "Failed to delete item."));
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Workspace
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Showing {tasks.length} of {total} focus item(s).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#18181B] text-xs font-semibold text-white hover:bg-zinc-800 shadow-sm"
        >
          <Plus className="h-4 w-4 text-[#D7F46E]" />
          <span>New Item</span>
        </button>
      </div>

      {/* Filters toolbar */}
      <div className="bg-white rounded-3xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value }))
            }
            placeholder="Filter by title or notes..."
            className="w-full rounded-full border border-zinc-200 bg-zinc-50 pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
          />
        </div>

        <select
          value={filters.status}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, status: e.target.value }))
          }
          className="rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>

        <select
          value={filters.priority}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, priority: e.target.value }))
          }
          className="rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
        >
          <option value="">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>

        <select
          value={filters.sort_by}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              sort_by: e.target.value,
              sort_order: e.target.value === "due_date" ? "asc" : "desc",
            }))
          }
          className="rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
        >
          <option value="created_at">Newest First</option>
          <option value="due_date">Earliest Due</option>
          <option value="priority">Highest Priority</option>
        </select>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 sm:col-span-2 lg:col-span-5 pl-2 pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.overdue_only}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, overdue_only: e.target.checked }))
            }
            className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
          />
          <span>Show overdue items only</span>
        </label>
      </div>

      {(error || actionError) && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error || actionError}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-zinc-500 gap-2 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-900" />
          <span>Loading workspace...</span>
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No matching items"
          description="Try clearing your filters or add a new item to get started."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#18181B] text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4 text-[#D7F46E]" />
              <span>New Item</span>
            </button>
          }
        />
      ) : (
        <TaskTable
          tasks={tasks}
          onEdit={openEditModal}
          onComplete={handleComplete}
          onDelete={(task) => setTaskToDelete(task)}
          busyTaskId={busyTaskId}
        />
      )}

      <TaskModal
        isOpen={modalOpen}
        task={editingTask}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
      />

      {taskToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 border border-zinc-200">
            <h3 className="text-base font-bold text-zinc-900">Delete Item?</h3>
            <p className="mt-2 text-sm text-zinc-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-zinc-900">
                &ldquo;{taskToDelete.title}&rdquo;
              </span>
              ? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setTaskToDelete(null)}
                className="px-4 py-2 rounded-full border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyTaskId === taskToDelete.id}
                onClick={confirmDelete}
                className="px-5 py-2 rounded-full bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
