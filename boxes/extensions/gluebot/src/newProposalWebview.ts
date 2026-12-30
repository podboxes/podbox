import * as vscode from 'vscode';

import {
  DEFAULT_PROPOSAL_CATEGORY,
  PROPOSAL_CATEGORIES,
  type ProposalCategory
} from './categoryCore';
import type { NewProposalInput } from './proposalForm';
import { FALLBACK_BOARD_LANES } from './proposalLanes';
import { DEFAULT_PRIORITY, PRIORITY_VALUES, type Priority } from './priorityCore';

export function showNewProposalModal(
  context: vscode.ExtensionContext,
  lanes: readonly string[] = FALLBACK_BOARD_LANES
): Promise<NewProposalInput | undefined> {
  return new Promise((resolve) => {
    let settled = false;
    let submitted = false;

    const finish = (value: NewProposalInput | undefined) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const panel = vscode.window.createWebviewPanel(
      'gluebot.newProposal',
      'New proposal',
      vscode.ViewColumn.Active,
      { enableScripts: true, retainContextWhenHidden: true }
    );

    const nonce = String(Date.now());
    panel.webview.html = getHtml(nonce, DEFAULT_PRIORITY, DEFAULT_PROPOSAL_CATEGORY, lanes);

    const sub = panel.webview.onDidReceiveMessage(
      (msg: Record<string, string | undefined> & { type: string }) => {
        if (msg.type === 'cancel') {
          submitted = true;
          finish(undefined);
          panel.dispose();
          return;
        }
        if (msg.type === 'submit') {
          const title = (msg.title ?? '').trim();
          const evidence = (msg.evidence ?? '').trim();
          const priority = (msg.priority ?? DEFAULT_PRIORITY) as Priority;
          const category = (msg.category ?? DEFAULT_PROPOSAL_CATEGORY) as ProposalCategory;
          if (!title || !evidence) {
            void vscode.window.showWarningMessage('Title and evidence are required.');
            return;
          }
          if (!PRIORITY_VALUES.includes(priority)) {
            void vscode.window.showWarningMessage('Invalid priority.');
            return;
          }
          if (!PROPOSAL_CATEGORIES.includes(category)) {
            void vscode.window.showWarningMessage('Invalid category.');
            return;
          }
          submitted = true;
          const payload: NewProposalInput = {
            title,
            evidence,
            proposedImprovement: (msg.proposedImprovement ?? '').trim(),
            suggestedScope: (msg.suggestedScope ?? '').trim(),
            filesInvolved: (msg.crossStackFiles ?? '').trim(),
            duplicateCheck: (msg.duplicateCheck ?? '').trim(),
            priority,
            category,
            suggestedLane: (msg.suggestedLane ?? '').trim()
          };
          panel.dispose();
          queueMicrotask(() => finish(payload));
        }
      }
    );

    panel.onDidDispose(() => {
      sub.dispose();
      if (!submitted) {
        finish(undefined);
      }
    });

    context.subscriptions.push(panel);
  });
}

function getHtml(
  nonce: string,
  defaultPriority: string,
  defaultCategory: string,
  lanes: readonly string[]
): string {
  const priorityOptions = PRIORITY_VALUES.map(
    (p) => `<option value="${p}"${p === defaultPriority ? ' selected' : ''}>${p}</option>`
  ).join('');
  const categoryOptions = PROPOSAL_CATEGORIES.map(
    (c) => `<option value="${c}"${c === defaultCategory ? ' selected' : ''}>${c}</option>`
  ).join('');
  const laneOptions = [
    `<option value="">— none —</option>`,
    ...lanes.map((lane) => `<option value="${lane}">${lane}</option>`)
  ].join('');
  const csp = `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <style>
    body {
      font-family: var(--vscode-font-family);
      margin: 0;
      color: var(--vscode-foreground);
      display: flex;
      flex-direction: column;
      height: 100vh;
    }
    .scroll { flex: 1; overflow-y: auto; padding: 16px 16px 8px; }
    label { display: block; font-size: 11px; font-weight: 600; margin-bottom: 4px; opacity: 0.92; }
    .hint { font-size: 10px; opacity: 0.65; margin: -6px 0 8px; line-height: 1.35; }
    input, textarea, select {
      width: 100%; box-sizing: border-box; margin-bottom: 14px;
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border: 1px solid var(--vscode-input-border);
      padding: 8px; border-radius: 4px; font-size: 12px;
    }
    textarea { min-height: 72px; resize: vertical; line-height: 1.45; }
    textarea.tall { min-height: 96px; }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .row2 > div { min-width: 0; }
    .actions {
      flex-shrink: 0;
      display: flex; gap: 8px; justify-content: flex-end;
      padding: 12px 16px; border-top: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.35));
    }
    button {
      padding: 6px 14px; cursor: pointer; border-radius: 4px;
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none; font-size: 12px;
    }
    button.secondary {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
  </style>
</head>
<body>
  <div class="scroll">
    <label for="title">Title *</label>
    <input id="title" type="text" placeholder="Short imperative title" autofocus />
    <div class="row2">
      <div>
        <label for="priority">Priority</label>
        <select id="priority">${priorityOptions}</select>
      </div>
      <div>
        <label for="category">Category</label>
        <select id="category">${categoryOptions}</select>
      </div>
    </div>
    <label for="suggestedLane">Suggested lane (optional)</label>
    <select id="suggestedLane">${laneOptions}</select>
    <label for="evidence">Evidence / observation *</label>
    <p class="hint">What you saw: paths, behavior, grep. Required before PM review.</p>
    <textarea id="evidence" class="tall" placeholder="Describe the observation…"></textarea>
    <label for="proposedImprovement">Proposed improvement</label>
    <p class="hint">What should change and why it helps v2 or long-term maintainability.</p>
    <textarea id="proposedImprovement" class="tall" placeholder="The change you want…"></textarea>
    <label for="suggestedScope">Suggested scope</label>
    <p class="hint">One outcome per line; saved as checklist bullets for PM promotion.</p>
    <textarea id="suggestedScope" placeholder="Outcome one&#10;Outcome two"></textarea>
    <label for="crossStackFiles">Cross-stack files involved</label>
    <p class="hint">One path per line (repo-relative).</p>
    <textarea id="crossStackFiles" placeholder="src/path/to/file.ts&#10;tests/path/to/test.ts"></textarea>
    <label for="duplicateCheck">Duplicate check</label>
    <p class="hint">Backlog / proposal ids searched; why this is not already covered.</p>
    <textarea id="duplicateCheck" placeholder="Searched TASK-… / PROP-…; not duplicated because…"></textarea>
  </div>
  <div class="actions">
    <button type="button" class="secondary" id="cancel">Cancel</button>
    <button type="button" id="submit">Save proposal</button>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    function val(id) { return document.getElementById(id).value; }
    function sendSubmit() {
      vscode.postMessage({
        type: 'submit',
        title: val('title'),
        evidence: val('evidence'),
        proposedImprovement: val('proposedImprovement'),
        suggestedScope: val('suggestedScope'),
        crossStackFiles: val('crossStackFiles'),
        duplicateCheck: val('duplicateCheck'),
        priority: val('priority'),
        category: val('category'),
        suggestedLane: val('suggestedLane'),
      });
    }
    document.getElementById('cancel').addEventListener('click', () => {
      vscode.postMessage({ type: 'cancel' });
    });
    document.getElementById('submit').addEventListener('click', () => sendSubmit());
  </script>
</body>
</html>`;
}
