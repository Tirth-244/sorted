const PRIORITY_STYLES = {
  low: {
    label: "Low",
    classes: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  medium: {
    label: "Medium",
    classes: "bg-[#C6BDF2]/35 text-zinc-900 border-[#C6BDF2]",
  },
  high: {
    label: "High",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export default function PriorityBadge({ priority }) {
  const style = PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style.classes}`}
    >
      {style.label}
    </span>
  );
}
