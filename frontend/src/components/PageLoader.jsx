export function PageSpinner({ light = false, className = '' }) {
  return (
    <span
      className={`page-spinner ${light ? 'page-spinner-light' : ''} ${className}`}
      aria-hidden
    />
  );
}

export default function PageLoader({ label, fill = true }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 ${
        fill ? 'min-h-[52vh]' : 'py-10'
      }`}
    >
      <PageSpinner />
      {label ? <p className="text-[13px] font-medium text-[#9ca3af]">{label}</p> : null}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="skeleton-bar h-4 w-28" />
              <div className="skeleton-bar h-3 w-20" />
            </div>
            <div className="skeleton-bar h-6 w-16 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="skeleton-bar -mx-3 h-8 rounded-none" />
      <div className="skeleton-bar h-[120px] w-full rounded-2xl" />
      <div className="grid grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <div className="skeleton-bar h-12 w-12 rounded-2xl" />
            <div className="skeleton-bar h-3 w-10" />
          </div>
        ))}
      </div>
      <div className="skeleton-bar h-40 w-full rounded-2xl" />
      <div className="skeleton-bar h-28 w-full rounded-2xl" />
    </div>
  );
}

export function BusyLabel({ busy, idle, busyText, light = true }) {
  if (!busy) return idle;
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <PageSpinner light={light} className="h-4 w-4 border-2" />
      {busyText || idle}
    </span>
  );
}
