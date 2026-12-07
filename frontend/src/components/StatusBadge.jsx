const STATUS_STYLES = {
  pending: {
    label: "Pending",
    classes: "bg-[#D7F46E]/60 text-zinc-900 border-[#c6e355]",
  },
  in_progress: {
    label: "In Progress",
    classes: "bg-[#18181B] text-white border-[#18181B]",
  },
  completed: {
    label: "Completed",
    classes: "bg-[#C6BDF2]/50 text-zinc-900 border-[#b2a6ea]",
  },
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.pending;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style.classes}`}
    >
      {style.label}
    </span>
  );
}
