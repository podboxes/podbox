import * as vscode from 'vscode';

import { EMPTY_BOARD_FILTERS, filterSummary, type BoardFilters } from './boardFilters';
import { PROPOSAL_CATEGORIES } from './categoryCore';
import { loadBoardLanes } from './proposalLanes';
import { PRIORITY_VALUES } from './priorityCore';
import { findBoardRootUri } from './boardPaths';

export async function pickBoardFilters(current: BoardFilters): Promise<BoardFilters | undefined> {
  type PickItem = vscode.QuickPickItem & { filterKey?: keyof BoardFilters; value?: string | null };

  const plannerRoot = await findBoardRootUri(vscode.workspace.workspaceFolders);
  const lanes = plannerRoot ? await loadBoardLanes(plannerRoot) : [];

  const items: PickItem[] = [
    {
      label: '$(clear-all) Clear all filters',
      filterKey: 'priority',
      value: null,
      description: 'Show entire board',
      alwaysShow: true
    },
    { label: '', kind: vscode.QuickPickItemKind.Separator },
    { label: 'Priority', kind: vscode.QuickPickItemKind.Separator },
    { label: 'Any priority', filterKey: 'priority', value: null },
    ...PRIORITY_VALUES.map((p) => ({
      label: p,
      filterKey: 'priority' as const,
      value: p,
      description: current.priority === p ? 'current' : undefined
    })),
    { label: '', kind: vscode.QuickPickItemKind.Separator },
    { label: 'Category (proposals)', kind: vscode.QuickPickItemKind.Separator },
    { label: 'Any category', filterKey: 'category', value: null },
    ...PROPOSAL_CATEGORIES.map((c) => ({
      label: c,
      filterKey: 'category' as const,
      value: c,
      description: current.category === c ? 'current' : undefined
    })),
    { label: '', kind: vscode.QuickPickItemKind.Separator },
    { label: 'Lane (tasks)', kind: vscode.QuickPickItemKind.Separator },
    { label: 'Any lane', filterKey: 'lane', value: null },
    ...lanes.map((lane) => ({
      label: lane,
      filterKey: 'lane' as const,
      value: lane,
      description: current.lane === lane ? 'current' : undefined
    }))
  ];

  const picked = await vscode.window.showQuickPick(items, {
    title: 'Board filters',
    placeHolder: filterSummary(current)
  });
  if (!picked) return undefined;
  if (picked.label.includes('Clear all filters')) {
    return { ...EMPTY_BOARD_FILTERS };
  }
  if (!picked.filterKey) return undefined;

  const next = { ...current };
  if (picked.filterKey === 'priority') {
    next.priority = picked.value as BoardFilters['priority'];
  } else if (picked.filterKey === 'category') {
    next.category = picked.value as BoardFilters['category'];
  } else if (picked.filterKey === 'lane') {
    next.lane = picked.value ?? null;
  }
  return next;
}
