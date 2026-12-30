// Self-contained board domain helpers for the Gluebot VS Code extension.
// Zero monorepo dependencies — matches the Gluebot Blood CLI schema.

export const PRIORITY_VALUES = ['critical', 'high', 'normal', 'low'] as const;
export type Priority = (typeof PRIORITY_VALUES)[number];

export const PRIORITY_RANK: Record<Priority, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3
};

export const PROPOSAL_CATEGORIES = ['enhancement', 'defect'] as const;
export type ProposalCategory = (typeof PROPOSAL_CATEGORIES)[number];

export const DEFAULT_LANES = ['core', 'ui', 'infra', 'hygiene'] as const;

export function normalizePriority(value: unknown): Priority {
  if (typeof value !== 'string') return 'normal';
  const lower = value.trim().toLowerCase();
  if ((PRIORITY_VALUES as readonly string[]).includes(lower)) {
    return lower as Priority;
  }
  return 'normal';
}

export function normalizeCategory(value: unknown): ProposalCategory | undefined {
  if (typeof value !== 'string') return undefined;
  const lower = value.trim().toLowerCase();
  if (lower === 'defect' || lower === 'bug') return 'defect';
  if (lower === 'enhancement' || lower === 'feature') return 'enhancement';
  return undefined;
}

export function categoryLabel(category: ProposalCategory): string {
  return category === 'defect' ? 'Defect' : 'Enhancement';
}

export function compareByPriorityThenId(
  a: { priority: Priority; id: string },
  b: { priority: Priority; id: string }
): number {
  const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (rankDiff !== 0) return rankDiff;
  return a.id.localeCompare(b.id, undefined, { numeric: true });
}

export interface BoardFilters {
  priority: Priority | null;
  category: ProposalCategory | null;
  lane: string | null;
}

export const EMPTY_BOARD_FILTERS: BoardFilters = {
  priority: null,
  category: null,
  lane: null
};

export function filtersActive(filters: BoardFilters): boolean {
  return Boolean(filters.priority || filters.category || filters.lane);
}

export function filterSummary(filters: BoardFilters): string {
  const parts: string[] = [];
  if (filters.priority) parts.push(`priority=${filters.priority}`);
  if (filters.category) parts.push(`category=${filters.category}`);
  if (filters.lane) parts.push(`lane=${filters.lane}`);
  return parts.join(', ');
}

export interface FilterableItem {
  priority: Priority;
  category?: ProposalCategory;
  lane?: string;
}

export function applyBoardFilters<T extends FilterableItem>(
  items: T[],
  filters: BoardFilters
): T[] {
  if (!filtersActive(filters)) return items;
  return items.filter((item) => {
    if (filters.priority && item.priority !== filters.priority) return false;
    if (filters.category && item.category !== filters.category) return false;
    if (filters.lane && item.lane !== filters.lane) return false;
    return true;
  });
}

export interface BlockableItem {
  blockedBy: string[];
  blockingCount: number;
  home?: string;
}

export function isPausedBlockedTask(item: BlockableItem): boolean {
  return item.blockedBy.length > 0;
}

export function isActiveBlockerTask(item: BlockableItem): boolean {
  return item.blockedBy.length === 0 && item.blockingCount > 0;
}

export function showsInWorkflowColumn(item: BlockableItem, column: 'backlog' | 'in-progress'): boolean {
  return item.home === column && !isPausedBlockedTask(item) && !isActiveBlockerTask(item);
}

export function parseLanesContent(content: string): string[] {
  const lanes: string[] = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('- ')) continue;
    const slug = line.slice(2).trim();
    if (/^[a-z0-9][a-z0-9-]*$/.test(slug) && !lanes.includes(slug)) {
      lanes.push(slug);
    }
  }
  return lanes;
}

export function slugify(title: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  );
}

export function formatId(prefix: 'TASK' | 'PROP', num: number): string {
  return `${prefix}-${String(num).padStart(3, '0')}`;
}

export function parseIdNumber(idOrFilename: string, prefix: 'TASK' | 'PROP'): number | null {
  const re = new RegExp(`^${prefix}-(\\d+)`);
  const match = idOrFilename.match(re);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) ? num : null;
}

export interface ProposalFormInput {
  title: string;
  category: ProposalCategory;
  priority: Priority;
  suggestedLane: string;
  evidence: string;
  proposedImprovement: string;
  suggestedScope: string;
  filesInvolved: string;
  duplicateCheck: string;
}

export function validateProposalForm(input: ProposalFormInput): string | null {
  if (!input.title.trim()) return 'Title is required.';
  if (!input.evidence.trim()) return 'Evidence / observation is required.';
  return null;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}
