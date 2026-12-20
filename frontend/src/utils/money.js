export function formatUsd(value) {
  const n = Number(value || 0);
  return `${n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}

/** @deprecated use formatUsd */
export const formatKs = formatUsd;

export function formatPercent(rate) {
  return `${(Number(rate || 0) * 100).toFixed(1)}%`;
}
