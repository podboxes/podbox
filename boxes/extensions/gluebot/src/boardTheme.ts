import * as vscode from 'vscode';

import type { BoardSection } from './boardPaths';

const COLLAPSED_WHEN_EMPTY: BoardSection[] = ['approvals', 'blocked', 'blockers'];
const COLLAPSED_BY_DEFAULT: BoardSection[] = ['done', 'archive', 'proposals-rejected'];

export function sectionCollapsibleState(
  section: BoardSection,
  total: number
): vscode.TreeItemCollapsibleState {
  if (COLLAPSED_WHEN_EMPTY.includes(section) && total === 0) {
    return vscode.TreeItemCollapsibleState.Collapsed;
  }
  if (COLLAPSED_BY_DEFAULT.includes(section)) {
    return vscode.TreeItemCollapsibleState.Collapsed;
  }
  return vscode.TreeItemCollapsibleState.Expanded;
}

export function sectionIcon(section: BoardSection): vscode.ThemeIcon {
  switch (section) {
    case 'proposals-open':
      return new vscode.ThemeIcon('sparkle', new vscode.ThemeColor('charts.purple'));
    case 'approvals':
      return new vscode.ThemeIcon('bell-dot', new vscode.ThemeColor('editorWarning.foreground'));
    case 'blocked':
      return new vscode.ThemeIcon('warning', new vscode.ThemeColor('editorWarning.foreground'));
    case 'blockers':
      return new vscode.ThemeIcon('shield', new vscode.ThemeColor('charts.orange'));
    case 'proposals-rejected':
      return new vscode.ThemeIcon('close', new vscode.ThemeColor('charts.red'));
    case 'backlog':
      return new vscode.ThemeIcon('list-unordered', new vscode.ThemeColor('descriptionForeground'));
    case 'in-progress':
      return new vscode.ThemeIcon('sync', new vscode.ThemeColor('charts.blue'));
    case 'done':
      return new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('charts.green'));
    case 'archive':
      return new vscode.ThemeIcon('archive', new vscode.ThemeColor('disabledForeground'));
    default:
      return new vscode.ThemeIcon('folder');
  }
}

export function sectionLabel(section: BoardSection, visible: number, total: number): string {
  const base = sectionTitle(section);
  if (total === 0) return base;
  if (visible === total) return `${base} (${total})`;
  return `${base} (${visible}/${total})`;
}

function sectionTitle(section: BoardSection): string {
  switch (section) {
    case 'proposals-open':
      return 'Proposals';
    case 'approvals':
      return 'Approvals';
    case 'blocked':
      return 'Blocked';
    case 'blockers':
      return 'Active blockers';
    case 'proposals-rejected':
      return 'Rejected';
    case 'backlog':
      return 'Backlog';
    case 'in-progress':
      return 'In progress';
    case 'done':
      return 'Done';
    case 'archive':
      return 'Archive';
    default:
      return section;
  }
}
