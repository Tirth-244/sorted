import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import {
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "../utils/dateUtils";
import PriorityBadge from "./PriorityBadge";
import StatusBadge from "./StatusBadge";

export default function AIProposalCard({
  proposal,
  matchedTasks = [],
  confirmedState,
  onConfirm,
}) {
  const [draftCreates, setDraftCreates] = useState([]);
  const [draftUpdates, setDraftUpdates] = useState([]);
  const [draftDeletes, setDraftDeletes] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDraftCreates(
      (proposal?.proposed_tasks || []).map((t) => ({
        title: t.title || "",
        description: t.description || "",
        priority: t.priority || "medium",
        due_date_local: toDatetimeLocalValue(t.due_date),
      }))
    );
    setDraftUpdates(proposal?.proposed_updates || []);
    setDraftDeletes(proposal?.proposed_deletes || []);
    setDismissed(false);
  }, [proposal]);

  const hasActions =
    draftCreates.length > 0 ||
    draftUpdates.length > 0 ||
    draftDeletes.length > 0;

  if (!hasActions && !confirmedState) {
    return null;
  }

  if (confirmedState) {
    return (
      <div className="mt-3 rounded-2xl border border-[#c6e355] bg-[#D7F46E]/35 p-3.5 text-xs text-zinc-900 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-zinc-900 shrink-0" />
        <span className="font-semibold">{confirmedState}</span>
      </div>
    );
  }

  if (dismissed) {
    return (
      <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-500">
        Proposal dismissed — no changes were applied.
      </div>
    );
  }

  const matchedById = Object.fromEntries(
    matchedTasks.map((task) => [task.id, task])
  );

  const updateCreateRow = (idx, field, value) => {
    setDraftCreates((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const removeCreateRow = (idx) => {
    setDraftCreates((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeUpdateRow = (taskId) => {
    setDraftUpdates((prev) => prev.filter((item) => item.task_id !== taskId));
  };

  const removeDeleteRow = (taskId) => {
    setDraftDeletes((prev) => prev.filter((item) => item.task_id !== taskId));
  };

  const handleConfirmClick = async () => {
    const validCreates = draftCreates
      .map((item) => ({
        title: item.title.trim(),
        description: item.description.trim() || null,
        priority: item.priority,
        due_date: fromDatetimeLocalValue(item.due_date_local),
      }))
      .filter((item) => item.title.length > 0);

    if (
      validCreates.length === 0 &&
      draftUpdates.length === 0 &&
      draftDeletes.length === 0
    ) {
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm({
        create_tasks: validCreates,
        update_tasks: draftUpdates,
        delete_task_ids: draftDeletes.map((d) => d.task_id),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const deleteOnly =
    draftDeletes.length > 0 &&
    draftCreates.length === 0 &&
    draftUpdates.length === 0;

  return (
    <div className="mt-3 rounded-2xl border border-zinc-200 bg-[#F7F8FA] p-4 space-y-4">
      {draftCreates.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            Review Proposed Items ({draftCreates.length})
          </p>
          <div className="space-y-2">
            {draftCreates.map((task, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-zinc-200 bg-white p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={task.title}
                    onChange={(e) =>
                      updateCreateRow(idx, "title", e.target.value)
                    }
                    placeholder="Title"
                    className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => removeCreateRow(idx)}
                    className="p-1.5 rounded-full text-zinc-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Remove suggestion"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={task.priority}
                    onChange={(e) =>
                      updateCreateRow(idx, "priority", e.target.value)
                    }
                    className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>

                  <input
                    type="datetime-local"
                    value={task.due_date_local}
                    onChange={(e) =>
                      updateCreateRow(idx, "due_date_local", e.target.value)
                    }
                    className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {draftUpdates.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            Review Updates ({draftUpdates.length})
          </p>
          {draftUpdates.map((upd) => {
            const existing = matchedById[upd.task_id];
            return (
              <div
                key={upd.task_id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#C6BDF2] bg-[#C6BDF2]/20 p-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-zinc-900 truncate">
                    {upd.title || existing?.title || `Item #${upd.task_id}`}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    {upd.status && <StatusBadge status={upd.status} />}
                    {upd.priority && <PriorityBadge priority={upd.priority} />}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeUpdateRow(upd.task_id)}
                  className="p-1 text-zinc-400 hover:text-rose-600"
                  title="Remove update"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {draftDeletes.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Confirm Deletion ({draftDeletes.length})</span>
          </div>
          {draftDeletes.map((del) => (
            <div
              key={del.task_id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-rose-900 truncate">
                  {del.title || `Item #${del.task_id}`}
                </p>
                {del.reason && (
                  <p className="text-rose-700 mt-0.5">{del.reason}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeDeleteRow(del.task_id)}
                className="p-1 text-rose-400 hover:text-rose-700"
                title="Cancel deletion"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={submitting}
          onClick={() => setDismissed(true)}
          className="px-3.5 py-1.5 rounded-full border border-zinc-300 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={handleConfirmClick}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold disabled:opacity-60 ${
            deleteOnly
              ? "bg-rose-600 text-white hover:bg-rose-700"
              : "bg-[#18181B] text-white hover:bg-zinc-800"
          }`}
        >
          {submitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : deleteOnly ? (
            <Trash2 className="h-3.5 w-3.5" />
          ) : (
            <Check className="h-3.5 w-3.5 text-[#D7F46E]" />
          )}
          <span>{deleteOnly ? "Confirm Deletion" : "Confirm & Apply"}</span>
        </button>
      </div>
    </div>
  );
}
