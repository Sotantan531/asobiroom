export function issueRolls(
  secret: string,
  owner: string,
  id: string,
): Promise<{ v: 1; time: number; axes: string; draws: string }>;
export function verifyRolls(secret: string, owner: string, entry: unknown): Promise<void>;
