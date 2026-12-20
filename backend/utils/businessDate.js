/** Business calendar day for orders/tasks — Myanmar (Asia/Yangon). */

const TZ = 'Asia/Yangon';

/** Safe SQL fragment: today's date in Yangon. */
const SQL_TODAY = `(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Yangon')::date`;

/** Calendar date of a timestamp column in Yangon. */
function sqlDateYangon(column) {
  return `(timezone('Asia/Yangon', ${column}::timestamptz))::date`;
}

function todayStr(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

module.exports = { TZ, SQL_TODAY, sqlDateYangon, todayStr };
