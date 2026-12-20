let summary = null;
let wallet = null;

export function readTaskCache() {
  return { summary, wallet };
}

export function writeTaskCache(next = {}) {
  if (next.summary !== undefined) summary = next.summary;
  if (next.wallet !== undefined) wallet = next.wallet;
}

export function seedTaskCacheFromDashboard(dash) {
  if (!dash) return;
  const tasks = dash.tasks || {};
  writeTaskCache({
    wallet: dash.wallet || wallet,
    summary: {
      ...(summary || {}),
      daily_limit: tasks.daily_limit ?? summary?.daily_limit,
      completed_count: tasks.completed_count ?? summary?.completed_count,
      remaining_count: tasks.remaining_count ?? summary?.remaining_count,
      today_commission: dash.today_commission ?? summary?.today_commission,
      commission_rate: dash.level?.current?.commission_rate ?? summary?.commission_rate,
      level: dash.level?.current || summary?.level,
    },
  });
}

export function walletFromSummary(s, fallback = null) {
  if (s?.balance_gate?.available_balance != null) {
    return {
      ...(fallback || {}),
      available_balance: s.balance_gate.available_balance,
    };
  }
  return fallback;
}
