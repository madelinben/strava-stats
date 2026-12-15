/** Recurring groups recognised from activity titles (name must contain the text). */
export const GROUPS = [
  { id: 'parkrun', name: 'Parkrun', schedule: 'Saturdays', match: /parkrun/i },
  { id: 'chstr', name: 'CHSTR', schedule: 'Mondays', match: /chstr/i },
  { id: 'rcic', name: 'RCIC', schedule: 'Thursdays', match: /\brcic\b/i },
] as const;

export type GroupId = (typeof GROUPS)[number]['id'];

/** The group an activity title belongs to, or null. */
export function groupOf(activityName: string): GroupId | null {
  return GROUPS.find((g) => g.match.test(activityName))?.id ?? null;
}
