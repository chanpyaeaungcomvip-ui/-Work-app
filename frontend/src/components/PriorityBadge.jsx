const labels = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export default function PriorityBadge({ priority }) {
  return (
    <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold priority-${priority}`}>
      {labels[priority] || priority}
    </span>
  );
}
