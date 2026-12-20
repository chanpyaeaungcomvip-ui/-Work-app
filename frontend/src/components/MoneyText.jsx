export default function MoneyText({ value, size = 'md', className = '' }) {
  if (value == null || value === '') {
    return <span className={`font-amount font-bold ${className}`}>—</span>;
  }
  const num = Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sizes = {
    lg: 'text-[26px]',
    md: 'text-[22px]',
    sm: 'text-[13px]',
  };
  return (
    <span
      className={`font-amount inline-flex items-baseline gap-[0.35em] font-bold leading-none ${sizes[size] || sizes.md} ${className}`}
    >
      <span>{num}</span>
      <span className="text-[0.48em] font-semibold tracking-wide opacity-70">USD</span>
    </span>
  );
}
