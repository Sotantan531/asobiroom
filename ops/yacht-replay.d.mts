type ReplayVersion = 1 | 2 | 3;
type PreviewTables = Record<Exclude<ReplayVersion, 1>, () => Promise<{ faces: string }>>;

export function issueRolls(
  secret: string,
  owner: string,
  id: string,
  version?: ReplayVersion,
): Promise<{ v: ReplayVersion; time: number; axes: string; draws: string }>;
export function verifyRolls(
  secret: string,
  owner: string,
  entry: unknown,
  previewTables?: PreviewTables,
): Promise<void>;
