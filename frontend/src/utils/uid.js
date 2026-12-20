/** Public member ID shown in UI (starts at 10011). Internal `id` stays for API routes. */
export function displayUid(user) {
  if (!user) return '—';
  if (user.uid != null && user.uid !== '') return user.uid;
  if (user.id != null) return 10010 + Number(user.id);
  return '—';
}
