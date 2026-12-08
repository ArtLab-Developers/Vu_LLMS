/** VU academic calendar helpers shared by the shell and academic pages. */
export function currentSemester(date: Date = new Date()): string {
  const month = date.getMonth();
  const year = date.getFullYear();

  // VU semesters: Spring (Feb–May), Summer (Jun–Aug), Fall (Sep–Jan).
  if (month >= 7) {
    return `Fall ${year}`;
  }
  if (month >= 1 && month <= 4) {
    return `Spring ${year}`;
  }
  return `Summer ${year}`;
}
