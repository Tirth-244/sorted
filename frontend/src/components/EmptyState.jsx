export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-zinc-50 rounded-2xl border border-dashed border-zinc-300 p-8 text-center">
      {Icon && (
        <div className="mx-auto h-11 w-11 rounded-full bg-white shadow-sm flex items-center justify-center text-zinc-700 mb-3">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
      {description && (
        <p className="mt-1 text-xs text-zinc-500 max-w-sm mx-auto">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
