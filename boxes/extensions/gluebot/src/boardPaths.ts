import type { Uri, WorkspaceFolder } from 'vscode';
import * as vscode from 'vscode';

import { pathExists } from './workspaceIo';

export type BoardSection =
  | 'proposals-open'
  | 'approvals'
  | 'blocked'
  | 'blockers'
  | 'backlog'
  | 'in-progress'
  | 'done'
  | 'archive'
  | 'proposals-rejected';

/** Directories that hold TASK-* files. Approvals, Blocked, and Blockers are views, not folders. */
export type TaskFolder = 'backlog' | 'in-progress' | 'done' | 'archive';

export const TASK_FOLDERS: TaskFolder[] = ['backlog', 'in-progress', 'done', 'archive'];

export const TASK_PATTERN = /^TASK-\d+-.+\.md$/;
export const PROP_PATTERN = /^PROP-\d+-.+\.md$/;

export function isTaskFolder(section: BoardSection): section is TaskFolder {
  return (TASK_FOLDERS as readonly string[]).includes(section);
}

/**
 * Resolves the board root directory for a workspace.
 * Checks `gluebot.boardDir` setting first, then auto-discovers:
 *   1. `.gluebot/`
 *   2. `.board/`
 *   3. `board/`
 *   4. `tools/planner/board/`
 */
export async function findBoardRootUri(
  workspaceFolders: readonly WorkspaceFolder[] | undefined
): Promise<Uri | null> {
  if (!workspaceFolders?.length) return null;

  const configured = vscode.workspace
    .getConfiguration('gluebot')
    .get<string>('boardDir', '')
    .trim();

  for (const folder of workspaceFolders) {
    if (configured) {
      const candidate = vscode.Uri.joinPath(folder.uri, configured);
      if (await pathExists(candidate)) return candidate;
    }
    for (const rel of ['.gluebot', '.board', 'board', 'tools/planner/board']) {
      const candidate = vscode.Uri.joinPath(folder.uri, rel);
      if (await pathExists(candidate)) return candidate;
    }
  }
  return null;
}

export function sectionDirUri(boardRoot: Uri, section: BoardSection): Uri {
  if (section === 'proposals-open') {
    return vscode.Uri.joinPath(boardRoot, 'proposals');
  }
  if (section === 'proposals-rejected') {
    return vscode.Uri.joinPath(boardRoot, 'proposals', 'rejected');
  }
  if (section === 'approvals' || section === 'blocked' || section === 'blockers') {
    throw new Error(`${section} is a view, not a directory`);
  }
  return vscode.Uri.joinPath(boardRoot, section);
}

export function promotedProposalsDirUri(boardRoot: Uri): Uri {
  return vscode.Uri.joinPath(boardRoot, 'proposals', 'promoted');
}

export function proposalTemplateUri(boardRoot: Uri): Uri {
  return vscode.Uri.joinPath(boardRoot, 'proposals', '_TEMPLATE.md');
}

export async function findLanesFileUri(boardRoot: Uri): Promise<Uri | null> {
  const insideBoard = vscode.Uri.joinPath(boardRoot, 'lanes.md');
  if (await pathExists(insideBoard)) return insideBoard;
  const parent = vscode.Uri.joinPath(boardRoot, '..', 'lanes.md');
  if (await pathExists(parent)) return parent;
  return null;
}
