import * as vscode from 'vscode';

import { PRIORITY_VALUES, type Priority } from './priorityCore';
import type { BoardSection } from './boardPaths';
import type { ListedItem } from './boardLib';
import { categoryLabel, PROPOSAL_CATEGORIES, type ProposalCategory } from './categoryCore';

export async function pickPriority(
  current?: Priority,
  placeHolder = 'Priority'
): Promise<Priority | undefined> {
  const picked = await vscode.window.showQuickPick([...PRIORITY_VALUES], {
    placeHolder,
    title: 'Set priority',
    canPickMany: false
  });
  if (!picked) return undefined;
  return picked as Priority;
}

export function priorityIcon(priority: Priority): vscode.ThemeIcon {
  switch (priority) {
    case 'critical':
      return new vscode.ThemeIcon('error', new vscode.ThemeColor('errorForeground'));
    case 'high':
      return new vscode.ThemeIcon('warning', new vscode.ThemeColor('editorWarning.foreground'));
    case 'low':
      return new vscode.ThemeIcon('arrow-down');
    default:
      return new vscode.ThemeIcon('circle-outline');
  }
}

export function itemIcon(item: ListedItem, section: BoardSection): vscode.ThemeIcon {
  if (item.needsApproval || section === 'approvals') {
    return new vscode.ThemeIcon('bell-dot', new vscode.ThemeColor('editorWarning.foreground'));
  }
  if (item.blockedBy.length > 0 || section === 'blocked') {
    return new vscode.ThemeIcon('warning', new vscode.ThemeColor('editorWarning.foreground'));
  }
  if (item.priority === 'critical') {
    return new vscode.ThemeIcon('error', new vscode.ThemeColor('errorForeground'));
  }
  switch (section) {
    case 'proposals-open':
      return new vscode.ThemeIcon('git-pull-request', new vscode.ThemeColor('charts.purple'));
    case 'proposals-rejected':
      return new vscode.ThemeIcon('archive', new vscode.ThemeColor('charts.red'));
    case 'in-progress':
      return new vscode.ThemeIcon('sync', new vscode.ThemeColor('charts.blue'));
    case 'done':
      return new vscode.ThemeIcon('check', new vscode.ThemeColor('charts.green'));
    case 'archive':
      return new vscode.ThemeIcon('archive');
    default:
      return priorityIcon(item.priority);
  }
}

export async function pickCategory(
  current?: ProposalCategory
): Promise<ProposalCategory | undefined> {
  const picked = await vscode.window.showQuickPick([...PROPOSAL_CATEGORIES], {
    placeHolder: current ? `Current: ${categoryLabel(current)}` : 'Category',
    title: 'Proposal category'
  });
  return picked as ProposalCategory | undefined;
}
