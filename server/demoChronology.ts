/** Keep the six-day demo quote lifecycle entirely in the past, even at midnight. */
export function historicalEstimateCreatedAt(
  index: number,
  reference = new Date()
) {
  const created = new Date(reference);
  created.setUTCDate(created.getUTCDate() - Math.max(7, index % 180));
  created.setUTCHours(10 + (index % 8), 0, 0, 0);
  return created;
}
