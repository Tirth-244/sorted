import { Calendar, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { formatDateTime, isTaskOverdue } from "../utils/dateUtils";
import PriorityBadge from "./PriorityBadge";
import StatusBadge from "./StatusBadge";

export default function TaskTable({
  tasks,
  onEdit,
  onComplete,
  onDelete,
  busyTaskId,
}) {
  return (
    <div className="bg-white rounded-3xl shadow-sm overflow-hidden">
      <div className="divide-y divide-zinc-100">
        {tasks.map((task, idx) => {
          const overdue = isTaskOverdue(task);
          const isCompleted = task.status === "completed";
          const isBusy = busyTaskId === task.id;

          return (
            <div
              key={task.id}
              style={{ animationDelay: `${Math.min(idx, 10) * 45}ms` }}
              className="animate-list-item p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50/90 hover:translate-x-1 transition-all duration-200"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3
                    className={`text-sm font-semibold ${
                      isCompleted
                        ? "line-through text-zinc-400"
                        : "text-zinc-900"
                    }`}
                  >
                    {task.title}
                  </h3>
                  <PriorityBadge priority={task.priority} />
                  <StatusBadge status={task.status} />
                  {overdue && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                      Overdue
                    </span>
                  )}
                </div>

                {task.description && (
                  <p className="mt-1 text-sm text-zinc-500 line-clamp-2">
                    {task.description}
                  </p>
                )}

                <div className="mt-2 flex items-center gap-4 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDateTime(task.due_date)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isCompleted && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onComplete(task.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D7F46E] text-xs font-semibold text-zinc-900 hover:bg-[#cde963] disabled:opacity-50"
                    title="Mark as completed"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Complete</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onEdit(task)}
                  className="p-2 rounded-full border border-zinc-200 text-zinc-600 hover:bg-zinc-100 disabled:opacity-50"
                  title="Edit"
                  aria-label={`Edit ${task.title}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDelete(task)}
                  className="p-2 rounded-full border border-zinc-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  title="Delete"
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
