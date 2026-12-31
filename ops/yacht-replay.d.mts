export function issueRolls(
  secret: string,
  owner: string,
  id: string,
  version?: 1 | 2,
): Promise<{ v: 1 | 2; time: number; axes: string; draws: string }>;
export function verifyRolls(secret: string, owner: string, entry: unknown, v2Faces?: string): Promise<void>;
