/** Whole days from today, by the calendar in India. */
export const daysUntil = (d: Date) => { const day = (x: Date) => Math.floor((+x + 5.5 * 3600_000) / 86400_000); return day(d) - day(new Date()); };
/** "today", "tomorrow" or "in 5 days". */
export const inDays = (d: Date) => { const n = daysUntil(d); return n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`; };
