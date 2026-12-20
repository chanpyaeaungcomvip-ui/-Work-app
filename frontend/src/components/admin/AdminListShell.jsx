/**
 * Shared chrome for admin list pages — tight header, toolbar, table frame.
 */
import { useAdminI18n } from '../../context/AdminI18nContext';

export default function AdminListShell({
  title,
  description,
  count,
  actions,
  toolbar,
  children,
  alert,
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-2">
          <h1 className="text-[20px] font-bold text-[#111827]">{title}</h1>
          {count != null && (
            <span className="text-[13px] font-semibold tabular-nums text-[#9ca3af]">{count}</span>
          )}
          {description && <span className="hidden text-[12px] text-[#9ca3af] sm:inline">· {description}</span>}
        </div>
        {actions}
      </div>

      {alert}

      {toolbar && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-2.5 py-2 [&>*]:min-w-0 [&>input]:flex-1 [&>div]:min-w-[min(100%,200px)] [&>div]:flex-1 [&>select]:flex-1 [&>label]:flex-1 sm:[&>select]:flex-none sm:[&>label]:flex-none">
          {toolbar}
        </div>
      )}

      <div className="rounded-lg border border-[#e5e7eb] bg-white">{children}</div>
    </div>
  );
}

export function AdminPager({ page, total = 0, limit = 20, onPage }) {
  const { t } = useAdminI18n();
  const pages = Math.max(1, Math.ceil(Number(total || 0) / Math.max(1, Number(limit) || 20)));
  const current = Math.min(Math.max(1, Number(page) || 1), pages);
  return (
    <div className="flex items-center justify-between gap-2 border-t border-[#e5e7eb] px-3 py-2.5 text-[12px]">
      <span className="tabular-nums text-[#6b7280]">
        {t('common.items', { total, current, pages })}
      </span>
      <div className="flex gap-1">
        <button
          type="button"
          disabled={current <= 1}
          onClick={() => onPage?.(current - 1)}
          className="min-h-10 rounded-md border border-[#e5e7eb] px-3 py-2 font-semibold text-[#374151] disabled:opacity-35"
        >
          {t('common.prev')}
        </button>
        <button
          type="button"
          disabled={current >= pages}
          onClick={() => onPage?.(current + 1)}
          className="min-h-10 rounded-md border border-[#e5e7eb] px-3 py-2 font-semibold text-[#374151] disabled:opacity-35"
        >
          {t('common.next')}
        </button>
      </div>
    </div>
  );
}

export function AdminTable({ children, minWidth = '900px', cards, gridLines = false }) {
  const showCards = cards != null && !gridLines;
  return (
    <>
      {showCards && <div className="space-y-2 p-2 md:hidden">{cards}</div>}
      <div className={showCards ? 'hidden overflow-x-auto md:block' : 'overflow-x-auto'}>
        <table
          className={`w-full border-collapse text-left text-[13px] ${gridLines ? 'admin-grid-lines' : ''}`}
          style={{ minWidth }}
        >
          {children}
        </table>
      </div>
    </>
  );
}

export function AdminTh({ children, className = '', stickyRight = false }) {
  return (
    <th
      className={`whitespace-nowrap border-b border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-left text-[11px] font-semibold text-[#6b7280] ${
        stickyRight ? 'sticky right-0 z-10 shadow-[-4px_0_8px_rgba(0,0,0,0.04)]' : ''
      } ${className}`}
    >
      {children}
    </th>
  );
}

export function AdminTd({ children, className = '', nowrap = false, stickyRight = false }) {
  return (
    <td
      className={`border-b border-[#f3f4f6] px-3 py-2 align-middle ${nowrap ? 'whitespace-nowrap' : ''} ${
        stickyRight ? 'sticky right-0 z-[1] bg-white group-hover:bg-[#f9fafb]' : ''
      } ${className}`}
    >
      {children}
    </td>
  );
}
