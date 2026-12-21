import { eligibleJobs, jobChances } from './rules.js';

// One million equally likely pairs of integer rolls. Use the same integer
// counts for the sealed letter, the full odds sheet, and the winning ticket.
export const percent = (count) => count / 10000 + '%';
export function totals(items, book) {
  let unseen = 0,
    slots = 0;
  for (const { job, count } of items)
    if (!book[job.id]) {
      unseen++;
      slots += count;
    }
  return { unseen, slots };
}
export function forecast(edu, stats, log, book) {
  const items = jobChances(eligibleJobs(edu, stats, log));
  const wins = log.filter((row) => row.battle?.win).length;
  const strengths = stats
    .map((_, i) => i)
    .sort((a, b) => stats[b] - stats[a])
    .slice(0, 2);
  return { items, ...totals(items, book), wins, strengths };
}
