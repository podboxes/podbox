import matter from 'gray-matter';
import * as vscode from 'vscode';
import type { Uri } from 'vscode';

import {
  promotedProposalsDirUri,
  PROP_PATTERN,
  sectionDirUri,
  TASK_FOLDERS,
  TASK_PATTERN,
  type TaskFolder
} from './boardPaths';
import {
  compareByPriorityThenId,
  formatId,
  normalizeCategory,
  normalizePriority,
  parseIdNumber,
  PRIORITY_VALUES,
  slugify,
  todayIsoDate,
  type Priority,
  type ProposalCategory,
  type ProposalFormInput
} from './plannerCore';
import { deleteFile, ensureDirectory, listFileNames, readText, writeText } from './workspaceIo';

export { PRIORITY_VALUES, type Priority };

export interface ListedItem {
  filename: string;
  fileUri: Uri;
  id: string;
  title: string;
  priority: Priority;
  category?: ProposalCategory;
  lane?: string;
  blockedBy: string[];
  needsApproval: boolean;
  blockingCount: number;
  home?: TaskFolder;
}

export function parseBlockedBy(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter(
      (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0
    );
  }
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

export function parseNeedsApproval(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    return v === 'true' || v === 'yes' || v === 'pending';
  }
  return false;
}

export function sortListedItems(items: ListedItem[]): ListedItem[] {
  return [...items].sort((a, b) =>
    compareByPriorityThenId({ priority: a.priority, id: a.id }, { priority: b.priority, id: b.id })
  );
}

function itemFromRaw(
  raw: string,
  filename: string,
  fileUri: Uri,
  home?: TaskFolder
): ListedItem {
  const parsed = matter(raw);
  const id = (typeof parsed.data.id === 'string' && parsed.data.id.trim()) || filename.replace(/\.md$/, '');
  const title = (typeof parsed.data.title === 'string' && parsed.data.title.trim()) || filename;
  const lane =
    typeof parsed.data.lane === 'string' && parsed.data.lane.trim()
      ? parsed.data.lane.trim()
      : typeof parsed.data.suggested_lane === 'string' && parsed.data.suggested_lane.trim()
        ? parsed.data.suggested_lane.trim()
        : undefined;
  return {
    filename,
    fileUri,
    id,
    title,
    priority: normalizePriority(parsed.data.priority),
    category: normalizeCategory(parsed.data.category),
    lane,
    blockedBy: parseBlockedBy(parsed.data.blocked_by),
    needsApproval: parseNeedsApproval(parsed.data.needs_approval),
    blockingCount: 0,
    home
  };
}

export async function listTaskItems(boardRoot: Uri, folder: TaskFolder): Promise<ListedItem[]> {
  const dir = sectionDirUri(boardRoot, folder);
  const names = (await listFileNames(dir)).filter((n) => TASK_PATTERN.test(n));
  const items: ListedItem[] = [];
  for (const filename of names) {
    const fileUri = vscode.Uri.joinPath(dir, filename);
    try {
      const raw = await readText(fileUri);
      items.push(itemFromRaw(raw, filename, fileUri, folder));
    } catch {
      /* skip unreadable file */
    }
  }
  return sortListedItems(items);
}

export async function listProposalItems(boardRoot: Uri): Promise<ListedItem[]> {
  const dir = sectionDirUri(boardRoot, 'proposals-open');
  const names = (await listFileNames(dir)).filter((n) => PROP_PATTERN.test(n));
  const items: ListedItem[] = [];
  for (const filename of names) {
    const fileUri = vscode.Uri.joinPath(dir, filename);
    try {
      const raw = await readText(fileUri);
      items.push(itemFromRaw(raw, filename, fileUri));
    } catch {
      /* skip unreadable file */
    }
  }
  return sortListedItems(items);
}

export async function listRejectedProposalItems(boardRoot: Uri): Promise<ListedItem[]> {
  const dir = sectionDirUri(boardRoot, 'proposals-rejected');
  const names = (await listFileNames(dir)).filter((n) => PROP_PATTERN.test(n));
  const items: ListedItem[] = [];
  for (const filename of names) {
    const fileUri = vscode.Uri.joinPath(dir, filename);
    try {
      const raw = await readText(fileUri);
      items.push(itemFromRaw(raw, filename, fileUri));
    } catch {
      /* skip unreadable file */
    }
  }
  return sortListedItems(items);
}

export async function nextBoardId(boardRoot: Uri, prefix: 'TASK' | 'PROP'): Promise<string> {
  let maxNum = 0;
  const dirs: Uri[] = [
    sectionDirUri(boardRoot, 'proposals-open'),
    promotedProposalsDirUri(boardRoot),
    sectionDirUri(boardRoot, 'proposals-rejected'),
    ...TASK_FOLDERS.map((folder) => sectionDirUri(boardRoot, folder))
  ];
  for (const dir of dirs) {
    const names = await listFileNames(dir);
    for (const name of names) {
      const n = parseIdNumber(name, prefix);
      if (n !== null && n > maxNum) maxNum = n;
    }
  }
  return formatId(prefix, maxNum + 1);
}

export async function createProposalMarkdown(
  boardRoot: Uri,
  input: ProposalFormInput,
  submittedBy = 'operator'
): Promise<Uri> {
  const proposalsDir = sectionDirUri(boardRoot, 'proposals-open');
  await ensureDirectory(proposalsDir);
  const propId = await nextBoardId(boardRoot, 'PROP');
  const slug = slugify(input.title);
  const filename = `${propId}-${slug}.md`;
  const fileUri = vscode.Uri.joinPath(proposalsDir, filename);
  const today = todayIsoDate();

  const data: Record<string, unknown> = {
    id: propId,
    title: input.title.trim(),
    status: 'proposed',
    priority: input.priority,
    category: input.category,
    suggested_lane: input.suggestedLane.trim(),
    related_tasks: [],
    promoted_to: '',
    submitted_by: submittedBy,
    updated: today
  };

  const body = [
    '',
    '## Evidence / Observation',
    '',
    input.evidence.trim(),
    '',
    '## Proposed Improvement',
    '',
    input.proposedImprovement.trim() || input.title.trim(),
    '',
    '## Suggested Scope',
    '',
    input.suggestedScope.trim() || '- Define concrete acceptance criteria on promote',
    '',
    '## Files Involved',
    '',
    input.filesInvolved.trim() || '- (to be confirmed)',
    '',
    '## Duplicate Check',
    '',
    input.duplicateCheck.trim() || '(none)',
    '',
    '## PM Triage Notes',
    '',
    '(pending)',
    '',
    '## Comments',
    ''
  ].join('\n');

  await writeText(fileUri, matter.stringify(body, data));
  return fileUri;
}

export async function promoteProposalFile(
  boardRoot: Uri,
  proposalFilename: string,
  lane: string,
  blockedBy: string[]
): Promise<{ taskUri: Uri; taskId: string }> {
  const openDir = sectionDirUri(boardRoot, 'proposals-open');
  const promotedDir = promotedProposalsDirUri(boardRoot);
  const backlogDir = sectionDirUri(boardRoot, 'backlog');
  await ensureDirectory(promotedDir);
  await ensureDirectory(backlogDir);

  const propUri = vscode.Uri.joinPath(openDir, proposalFilename);
  const parsed = matter(await readText(propUri));
  const propId =
    (typeof parsed.data.id === 'string' && parsed.data.id.trim()) ||
    proposalFilename.replace(/\.md$/, '');
  const title = (typeof parsed.data.title === 'string' && parsed.data.title.trim()) || propId;
  const category = normalizeCategory(parsed.data.category);
  const isDefect = category === 'defect';
  const taskId = await nextBoardId(boardRoot, 'TASK');
  const rawSlug = slugify(title);
  const slug = isDefect && !rawSlug.startsWith('bug-') ? `bug-${rawSlug}` : rawSlug;
  const taskFilename = `${taskId}-${slug}.md`;
  const taskUri = vscode.Uri.joinPath(backlogDir, taskFilename);
  const today = todayIsoDate();

  const taskData: Record<string, unknown> = {
    id: taskId,
    title,
    status: 'backlog',
    priority: normalizePriority(parsed.data.priority),
    lane,
    kind: isDefect ? 'bug' : 'task',
    ...(category ? { category } : {}),
    blocked_by: blockedBy,
    needs_approval: false,
    promoted_from: propId,
    layers_touched: [],
    updated: today
  };

  const taskBody = [
    '',
    '## Context / Problem',
    '',
    `Promoted from \`${propId}\`.`,
    '',
    parsed.content.trim(),
    '',
    '## Definition of Done',
    '',
    '- [ ] Deliver outcome described in Context with automated tests',
    '',
    '## Agent Handoff Notes',
    '',
    '(not started)',
    '',
    '## Comments',
    ''
  ].join('\n');

  await writeText(taskUri, matter.stringify(taskBody, taskData));

  const archivedPropData: Record<string, unknown> = {
    ...parsed.data,
    status: 'promoted',
    promoted_to: taskId,
    updated: today
  };
  const archivedPropBody = `${parsed.content.trimEnd()}\n\n- ${today} — promoted to \`${taskId}\` (lane: \`${lane}\`).\n`;
  await writeText(
    vscode.Uri.joinPath(promotedDir, proposalFilename),
    matter.stringify(archivedPropBody, archivedPropData)
  );
  await deleteFile(propUri);

  return { taskUri, taskId };
}

export async function rejectProposalFile(
  boardRoot: Uri,
  proposalFilename: string,
  reason: string
): Promise<void> {
  const openDir = sectionDirUri(boardRoot, 'proposals-open');
  const rejectedDir = sectionDirUri(boardRoot, 'proposals-rejected');
  await ensureDirectory(rejectedDir);

  const propUri = vscode.Uri.joinPath(openDir, proposalFilename);
  const parsed = matter(await readText(propUri));
  const today = todayIsoDate();
  const data: Record<string, unknown> = {
    ...parsed.data,
    status: 'rejected',
    updated: today
  };
  const body = `${parsed.content.trimEnd()}\n\n- ${today} — rejected: ${reason.trim()}\n`;
  await writeText(vscode.Uri.joinPath(rejectedDir, proposalFilename), matter.stringify(body, data));
  await deleteFile(propUri);
}

export async function moveTaskFile(
  boardRoot: Uri,
  fileUri: Uri,
  destination: TaskFolder
): Promise<Uri> {
  const destDir = sectionDirUri(boardRoot, destination);
  await ensureDirectory(destDir);
  const filename = fileUri.path.split('/').pop() ?? '';
  const destUri = vscode.Uri.joinPath(destDir, filename);
  const parsed = matter(await readText(fileUri));
  const status = destination === 'archive' ? 'archived' : destination;
  const data: Record<string, unknown> = {
    ...parsed.data,
    status,
    updated: todayIsoDate()
  };
  await writeText(destUri, matter.stringify(parsed.content, data));
  if (destUri.toString() !== fileUri.toString()) {
    await deleteFile(fileUri);
  }
  return destUri;
}

export async function updateItemPriority(fileUri: Uri, priority: Priority): Promise<void> {
  const parsed = matter(await readText(fileUri));
  const data: Record<string, unknown> = {
    ...parsed.data,
    priority,
    updated: todayIsoDate()
  };
  await writeText(fileUri, matter.stringify(parsed.content, data));
}

export async function setTaskNeedsApproval(
  fileUri: Uri,
  needsApproval: boolean,
  note?: string
): Promise<void> {
  const parsed = matter(await readText(fileUri));
  const today = todayIsoDate();
  const data: Record<string, unknown> = {
    ...parsed.data,
    needs_approval: needsApproval,
    updated: today
  };
  let body = parsed.content;
  if (needsApproval && note?.trim()) {
    body = `${body.trimEnd()}\n\n- ${today} — approval requested: ${note.trim()}\n`;
  }
  await writeText(fileUri, matter.stringify(body, data));
}

export async function deleteTaskFile(fileUri: Uri): Promise<void> {
  await deleteFile(fileUri);
}

export async function deleteProposalFile(
  boardRoot: Uri,
  filename: string,
  bucket: 'open' | 'rejected'
): Promise<void> {
  const dir = sectionDirUri(boardRoot, bucket === 'rejected' ? 'proposals-rejected' : 'proposals-open');
  await deleteFile(vscode.Uri.joinPath(dir, filename));
}
