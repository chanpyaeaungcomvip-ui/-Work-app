export default function Modal({ open, title, subtitle, onClose, children, wide = false, xwide = false }) {
  if (!open) return null;

  const width = xwide ? 'max-w-4xl' : wide ? 'max-w-2xl' : 'max-w-lg';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-[#0f1c1a]/45"
        aria-label="Close modal"
        onClick={onClose}
      />
      <div
        className={`relative max-h-[100dvh] w-full ${width} animate-fade-up overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-h-[92vh] sm:rounded-2xl sm:p-6`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0f1c1a]">{title}</h2>
            {subtitle && <p className="mt-1 text-[12px] text-[#6b7280]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-[#0f1c1a]/60 hover:bg-[#f3f0ea]"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
