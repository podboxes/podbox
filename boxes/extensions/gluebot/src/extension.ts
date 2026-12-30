import * as vscode from 'vscode';

import { filtersActive, filterSummary } from './boardFilters';
import {
  createProposalMarkdown,
  deleteProposalFile,
  deleteTaskFile,
  moveTaskFile,
  promoteProposalFile,
  rejectProposalFile,
  setTaskNeedsApproval,
  updateItemPriority
} from './boardLib';
import { findBoardRootUri, type TaskFolder } from './boardPaths';
import { deliverAgentPrompt } from './cursorAgentChat';
import { pickBoardFilters } from './filterUi';
import { showNewProposalModal } from './newProposalWebview';
import { pickPriority } from './priorityUi';
import { loadBoardLanes } from './proposalLanes';
import { buildRolePrompt, GLUEBOT_ROLES } from './roles';
import { type BoardTreeItem, BoardTreeProvider } from './treeProvider';

export function activate(context: vscode.ExtensionContext): void {
  const tree = new BoardTreeProvider();
  const treeView = vscode.window.createTreeView('gluebot.board', {
    treeDataProvider: tree,
    showCollapseAll: true
  });
  const version =
    typeof context.extension.packageJSON.version === 'string'
      ? context.extension.packageJSON.version
      : '?';
  treeView.description = `v${version}`;
  context.subscriptions.push(treeView);

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.diagnose', async () => {
      const folders = vscode.workspace.workspaceFolders;
      const root = await findBoardRootUri(folders);
      const lines = [
        `Gluebot version: ${version}`,
        `Extension path: ${context.extensionPath}`,
        `Extension host: ${vscode.env.appHost}`,
        `Remote: ${vscode.env.remoteName ?? '(local)'}`,
        `Workspace folders: ${folders?.map((f) => f.uri.toString()).join('\n  ') ?? '(none)'}`,
        `Board root: ${root?.toString() ?? '(not found — run `gluebot init`)'}`
      ];
      const doc = await vscode.workspace.openTextDocument({
        content: lines.join('\n'),
        language: 'plaintext'
      });
      await vscode.window.showTextDocument(doc, { preview: true });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.refresh', () => tree.refresh())
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.boardFilters', async () => {
      const next = await pickBoardFilters(tree.filters);
      if (!next) return;
      tree.setFilters(next);
      treeView.message = filtersActive(next) ? `Filter: ${filterSummary(next)}` : undefined;
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.clearBoardFilters', () => {
      tree.setFilters({ priority: null, category: null, lane: null });
      treeView.message = undefined;
      void vscode.window.showInformationMessage('Board filters cleared');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.openItem', async (fileUri: vscode.Uri) => {
      const doc = await vscode.workspace.openTextDocument(fileUri);
      await vscode.window.showTextDocument(doc, { preview: false });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.startRole', async () => {
      const picked = await vscode.window.showQuickPick(
        GLUEBOT_ROLES.map((role) => ({
          label: role.label,
          description: role.id,
          detail: role.description,
          roleId: role.id
        })),
        { title: 'Start Gluebot role session' }
      );
      if (!picked) return;
      const focus = await vscode.window.showInputBox({
        title: `Gluebot ${picked.label}`,
        prompt: 'Optional focus area, lane, or TASK-NNN id'
      });
      if (focus === undefined) return;
      const prompt = buildRolePrompt(picked.roleId, focus);
      await deliverAgentPrompt(prompt, `Gluebot ${picked.label}`);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.addProposal', async () => {
      const boardRoot = await findBoardRootUri(vscode.workspace.workspaceFolders);
      if (!boardRoot) {
        void vscode.window.showErrorMessage('No board found. Run `gluebot init` first.');
        return;
      }
      const lanes = await loadBoardLanes(boardRoot);
      const input = await showNewProposalModal(context, lanes);
      if (!input) return;
      try {
        const fileUri = await createProposalMarkdown(boardRoot, input, 'operator');
        tree.refresh();
        const doc = await vscode.workspace.openTextDocument(fileUri);
        await vscode.window.showTextDocument(doc, { preview: false });
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.promoteProposal', async (node?: BoardTreeItem) => {
      const item = node?.item;
      if (!item?.filename) {
        void vscode.window.showErrorMessage('Select an open proposal.');
        return;
      }
      const boardRoot = await findBoardRootUri(vscode.workspace.workspaceFolders);
      if (!boardRoot) return;
      try {
        const lanes = await loadBoardLanes(boardRoot);
        const lane = await vscode.window.showQuickPick(lanes, {
          title: 'Promote to backlog — pick lane'
        });
        if (!lane) return;
        const blockedRaw = await vscode.window.showInputBox({
          prompt: 'blocked_by (comma-separated TASK ids, optional)'
        });
        const blockedBy =
          blockedRaw
            ?.split(',')
            .map((s) => s.trim())
            .filter(Boolean) ?? [];
        const { taskUri, taskId } = await promoteProposalFile(
          boardRoot,
          item.filename,
          lane,
          blockedBy
        );
        tree.refresh();
        const doc = await vscode.workspace.openTextDocument(taskUri);
        await vscode.window.showTextDocument(doc, { preview: false });
        void vscode.window.showInformationMessage(`Promoted to ${taskId}`);
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.rejectProposal', async (node?: BoardTreeItem) => {
      const item = node?.item;
      if (!item?.filename) return;
      const reason = await vscode.window.showInputBox({
        prompt: 'Rejection reason',
        validateInput: (v) => (v.trim() ? undefined : 'Required')
      });
      if (!reason) return;
      const boardRoot = await findBoardRootUri(vscode.workspace.workspaceFolders);
      if (!boardRoot) return;
      try {
        await rejectProposalFile(boardRoot, item.filename, reason);
        tree.refresh();
        void vscode.window.showInformationMessage('Proposal rejected');
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.deleteProposal', async (node?: BoardTreeItem) => {
      const item = node?.item;
      const boardRoot = await findBoardRootUri(vscode.workspace.workspaceFolders);
      if (!boardRoot || !item?.filename) return;
      const isRejected = node?.section === 'proposals-rejected';
      const confirm = await vscode.window.showWarningMessage(
        isRejected
          ? `Permanently delete rejected proposal ${item.id}?`
          : `Delete draft proposal ${item.id}?`,
        { modal: true },
        'Delete'
      );
      if (confirm !== 'Delete') return;
      try {
        await deleteProposalFile(boardRoot, item.filename, isRejected ? 'rejected' : 'open');
        tree.refresh();
        void vscode.window.showInformationMessage(`Deleted ${item.id}`);
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.setPriority', async (node?: BoardTreeItem) => {
      const fileUri = node?.item?.fileUri ?? vscode.window.activeTextEditor?.document.uri;
      if (!fileUri) return;
      const priority = await pickPriority();
      if (!priority) return;
      try {
        await updateItemPriority(fileUri, priority);
        tree.refresh();
        void vscode.window.showInformationMessage(`Priority set to ${priority}`);
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.moveTask', async (node?: BoardTreeItem) => {
      const item = node?.item;
      if (!item?.fileUri || !item.home) {
        void vscode.window.showErrorMessage('Select a task file.');
        return;
      }
      const boardRoot = await findBoardRootUri(vscode.workspace.workspaceFolders);
      if (!boardRoot) return;
      const destinations: { folder: TaskFolder; label: string }[] = [
        { folder: 'backlog', label: 'Backlog' },
        { folder: 'in-progress', label: 'In progress' },
        { folder: 'done', label: 'Done' },
        { folder: 'archive', label: 'Archive' }
      ];
      const picked = await vscode.window.showQuickPick(
        destinations
          .filter((dest) => dest.folder !== item.home)
          .map((dest) => ({ label: dest.label, folder: dest.folder })),
        { title: `Move ${item.id}`, placeHolder: `Currently in ${item.home}` }
      );
      if (!picked) return;
      try {
        await moveTaskFile(boardRoot, item.fileUri, picked.folder);
        tree.refresh();
        void vscode.window.showInformationMessage(`Moved ${item.id} to ${picked.label}`);
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.archiveTask', async (node?: BoardTreeItem) => {
      await moveCurrentTask(node, 'archive', tree);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.restoreTask', async (node?: BoardTreeItem) => {
      await moveCurrentTask(node, 'done', tree);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.deleteTask', async (node?: BoardTreeItem) => {
      const item = node?.item;
      if (!item?.fileUri || !item.home) return;
      const confirm = await vscode.window.showWarningMessage(
        `Delete ${item.id} from ${item.home}? This removes the markdown file.`,
        { modal: true },
        'Delete'
      );
      if (confirm !== 'Delete') return;
      try {
        await deleteTaskFile(item.fileUri);
        tree.refresh();
        void vscode.window.showInformationMessage(`Deleted ${item.id}`);
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('gluebot.toggleApproval', async (node?: BoardTreeItem) => {
      const item = node?.item;
      if (!item?.fileUri || !item.home) return;
      const next = !item.needsApproval;
      let note: string | undefined;
      if (next) {
        note = await vscode.window.showInputBox({
          title: `Flag ${item.id} for approval`,
          prompt: 'What needs a decision? (optional)'
        });
        if (note === undefined) return;
      }
      try {
        await setTaskNeedsApproval(item.fileUri, next, note);
        tree.refresh();
        void vscode.window.showInformationMessage(
          next ? `${item.id} is in Approvals` : `Cleared approval on ${item.id}`
        );
      } catch (err) {
        void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
      }
    })
  );

  let refreshTimeout: ReturnType<typeof setTimeout> | null = null;
  const debouncedRefresh = () => {
    if (refreshTimeout) clearTimeout(refreshTimeout);
    refreshTimeout = setTimeout(() => {
      refreshTimeout = null;
      tree.refresh();
    }, 250);
  };

  for (const glob of ['**/.gluebot/**/*.md', '**/.board/**/*.md', '**/board/**/*.md', '**/tools/planner/board/**/*.md']) {
    const watcher = vscode.workspace.createFileSystemWatcher(glob);
    watcher.onDidCreate(debouncedRefresh);
    watcher.onDidChange(debouncedRefresh);
    watcher.onDidDelete(debouncedRefresh);
    context.subscriptions.push(watcher);
  }
}

async function moveCurrentTask(
  node: BoardTreeItem | undefined,
  dest: TaskFolder,
  tree: BoardTreeProvider
): Promise<void> {
  const item = node?.item;
  if (!item?.fileUri || !item.home || item.home === dest) return;
  const boardRoot = await findBoardRootUri(vscode.workspace.workspaceFolders);
  if (!boardRoot) return;
  try {
    await moveTaskFile(boardRoot, item.fileUri, dest);
    tree.refresh();
    void vscode.window.showInformationMessage(
      dest === 'archive' ? `Archived ${item.id}` : `Restored ${item.id} to Done`
    );
  } catch (err) {
    void vscode.window.showErrorMessage(err instanceof Error ? err.message : String(err));
  }
}

export function deactivate(): void {}
