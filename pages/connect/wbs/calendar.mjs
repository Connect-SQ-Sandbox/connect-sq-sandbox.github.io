const koreaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });
export const daySize = 64;

export function toDate(key) { return new Date(key + "T00:00:00Z"); }
export function keyOf(date) { return date.toISOString().slice(0, 10); }
export function todayKey(now = new Date()) { return koreaDate.format(now); }

export function addDays(key, count) {
  const date = toDate(key);
  date.setUTCDate(date.getUTCDate() + count);
  return keyOf(date);
}

export function firstOfMonth(key, offset = 0) {
  const date = toDate(key);
  return keyOf(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)));
}

export function monday(key) { return addDays(key, -((toDate(key).getUTCDay() + 6) % 7)); }

export function weekLabel(weekStart) {
  // The Thursday assigns the week to its month and ISO week-numbering year.
  const thursday = toDate(addDays(weekStart, 3));
  const firstDayOfYear = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  const weekOfYear = Math.floor((thursday.getTime() - firstDayOfYear) / sevenDays) + 1;
  const weekOfMonth = Math.ceil(thursday.getUTCDate() / 7);
  return `${thursday.getUTCMonth() + 1}월 ${weekOfMonth}주차 · ${weekOfYear}주`;
}

export function isWeekday(day) {
  const weekday = toDate(day).getUTCDay();
  return weekday > 0 && weekday < 6;
}

export function calendarRange(month) {
  const min = firstOfMonth(month, -24);
  const end = firstOfMonth(month, 25);
  const days = [];
  for (let day = min; day < end; day = addDays(day, 1)) {
    if (isWeekday(day)) days.push(day);
  }
  return { min, max: addDays(end, -1), days };
}

export function dateIndex(days, date) {
  const index = days.findIndex((day) => day >= date);
  return index === -1 ? days.length - 1 : index;
}
