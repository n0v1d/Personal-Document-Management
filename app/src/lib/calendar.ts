export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export const YEARS_PER_PAGE = 20;

/** The first year of the page of years that holds `year`. */
export const yearPage = (year: number) => Math.floor(year / YEARS_PER_PAGE) * YEARS_PER_PAGE;

/** Six Monday-first weeks for a month (0 = January), with null for the blank cells. */
export function monthGrid(year: number, month: number): (number | null)[] {
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: 42 }, (_, i) => (i >= blanks && i < blanks + days ? i - blanks + 1 : null));
}
