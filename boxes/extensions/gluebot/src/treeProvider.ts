import * as vscode from 'vscode';

import {
  applyBoardFilters,
  EMPTY_BOARD_FILTERS,
  filterSummary,
  type BoardFilters
} from './boardFilters';
import {
  listProposalItems,
  listRejectedProposalItems,
  listTaskItems,
  type ListedItem
} from './boardLib';
import { findBoardRootUri, type BoardSection } from './boardPaths';
import { sectionCollapsibleState, sectionIcon, sectionLabel } from './boardTheme';
import { categoryLabel } from './categoryCore';
import { isActiveBlockerTask, isPausedBlockedTask, showsInWorkflowColumn } from './plannerCore';
import { itemIcon } from './priorityUi';

export const EMPTY_WORKSPACE_HINT =
  'No board found. Run `gluebot init` in your repo, or set Gluebot › Board Dir (gluebot.boardDir).';

const BOARD_SECTIONS: BoardSection[] = [
  'proposals-open',
  'approvals',
  'blocked',
  'blockers',
  'backlog',
  'in-progress',
  'done',
  'archive',
  'proposals-rejected'
];

function annotateBlocking(items: ListedItem[], open: ListedItem[]): ListedItem[] {
  const counts = new Map<string, number>();
  for (const item of open) {
    for (const id of item.blockedBy) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return items.map((item) => ({ ...item, blockingCount: counts.get(item.id) ?? 0 }));
}

function itemDescriptionBits(item: ListedItem): string[] {
  const bits: string[] = [];
  if (item.needsApproval) bits.push('approval');
  if (item.blockedBy.length) bits.push('blocked');
  else if (item.blockingCount) {
    bits.push(item.blockingCount === 1 ? 'blocks 1' : `blocks ${item.blockingCount}`);
  }
  if (item.lane) bits.push(item.lane);
  if (item.priority !== 'normal') bits.push(item.priority);
  if (item.category) bits.push(categoryLabel(item.category));
  return bits;
}

function emptySectionMessage(section: BoardSection): string {
  switch (section) {
    case 'proposals-open':
      return 'No open proposals';
    case 'proposals-rejected':
      return 'No rejected proposals';
    case 'approvals':
      return 'Nothing waiting on you';
    case 'blocked':
      return 'No blocked tasks';
    case 'blockers':
      return 'No active blockers';
    case 'archive':
      return 'Nothing archived';
    default:
      return 'Empty';
  }
}

export type TreeNodeKind = 'section' | 'item' | 'empty' | 'missing';

export class BoardTreeItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly kind: TreeNodeKind,
    public readonly section?: BoardSection,
    public readonly item?: ListedItem
  ) {
    super(label, collapsibleState);
    if (kind === 'section' && section) {
      this.id = `gluebot:section:${section}`;
      this.iconPath = sectionIcon(section);
      if (section === 'proposals-open') {
        this.contextValue = 'proposalsSection';
      }
    }
    if (kind === 'item' && item && section) {
      this.id = `gluebot:item:${section}:${item.fileUri.toString()}`;
      const pathLabel = item.fileUri.fsPath.replace(/\\/g, '/');
      const isProposal =
        section === 'proposals-open' ||
        section === 'proposals-rejected' ||
        pathLabel.includes('/proposals/');
      if (isProposal && section === 'proposals-rejected') {
        this.contextValue = 'rejectedProposalItem';
      } else if (isProposal) {
        this.contextValue = 'proposalItem';
      } else if (item.home) {
        this.contextValue = `task:${item.home}`;
      } else {
        this.contextValue = 'task:backlog';
      }
      this.resourceUri = item.fileUri;
      this.command = {
        command: 'gluebot.openItem',
        title: 'Open',
        arguments: [item.fileUri]
      };
      this.description = itemDescriptionBits(item).join(' · ');
      const tip = [
        item.title,
        item.id,
        item.lane ? `lane ${item.lane}` : undefined,
        item.priority,
        item.category ? categoryLabel(item.category) : undefined,
        item.blockedBy.length ? `blocked by ${item.blockedBy.join(', ')}` : undefined,
        item.blockingCount
          ? `blocks ${item.blockingCount} open task${item.blockingCount === 1 ? '' : 's'}`
          : undefined,
        item.needsApproval ? 'needs your approval' : undefined,
        item.home ? `folder ${item.home}` : undefined,
        pathLabel
      ].filter(Boolean);
      this.tooltip = tip.join('\n');
      this.iconPath = itemIcon(item, section);
    }
    if (kind === 'missing') {
      this.id = 'gluebot:missing';
      this.iconPath = new vscode.ThemeIcon('warning');
    }
    if (kind === 'empty') {
      if (section) this.id = `gluebot:empty:${section}`;
      this.iconPath = new vscode.ThemeIcon('info');
    }
  }
}

export class BoardTreeProvider implements vscode.TreeDataProvider<BoardTreeItem> {
  private readonly _onDidChange = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this._onDidChange.event;
  filters: BoardFilters = { ...EMPTY_BOARD_FILTERS };
  private refreshSeq = 0;
  private listMemoSeq = -1;
  private listMemoRoot = '';
  private listMemoOpen: ListedItem[] | undefined;
  private readonly listMemoBySection = new Map<BoardSection, ListedItem[]>();

  refresh(): void {
    this.refreshSeq++;
    this._onDidChange.fire();
  }

  setFilters(filters: BoardFilters): void {
    this.filters = filters;
    this.refresh();
  }

  getTreeItem(element: BoardTreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: BoardTreeItem): Promise<BoardTreeItem[]> {
    const seq = this.refreshSeq;
    const children = await this.buildChildren(element, seq);
    return seq === this.refreshSeq ? children : [];
  }

  private async buildChildren(element: BoardTreeItem | undefined, seq: number): Promise<BoardTreeItem[]> {
    const root = await findBoardRootUri(vscode.workspace.workspaceFolders);
    if (!root) {
      return [
        new BoardTreeItem(EMPTY_WORKSPACE_HINT, vscode.TreeItemCollapsibleState.None, 'missing')
      ];
    }

    if (!element) {
      const nodes: BoardTreeItem[] = [];
      for (const section of BOARD_SECTIONS) {
        const allItems = await this.loadSectionItemsCached(root, section, seq);
        const visible = applyBoardFilters(allItems, this.filters).length;
        nodes.push(
          new BoardTreeItem(
            sectionLabel(section, visible, allItems.length),
            sectionCollapsibleState(section, allItems.length),
            'section',
            section
          )
        );
      }
      return nodes;
    }

    if (element.kind !== 'section' || !element.section) {
      return [];
    }

    const allItems = await this.loadSectionItemsCached(root, element.section, seq);
    const items = applyBoardFilters(allItems, this.filters);

    if (!items.length) {
      const msg =
        allItems.length > 0
          ? `No matches (${filterSummary(this.filters)})`
          : emptySectionMessage(element.section);
      return [new BoardTreeItem(msg, vscode.TreeItemCollapsibleState.None, 'empty', element.section)];
    }

    return items.map(
      (item) =>
        new BoardTreeItem(item.title, vscode.TreeItemCollapsibleState.None, 'item', element.section, item)
    );
  }

  private resetListMemo(seq: number, root: vscode.Uri): void {
    const key = root.toString();
    if (this.listMemoSeq === seq && this.listMemoRoot === key) return;
    this.listMemoSeq = seq;
    this.listMemoRoot = key;
    this.listMemoOpen = undefined;
    this.listMemoBySection.clear();
  }

  private async loadSectionItemsCached(
    root: vscode.Uri,
    section: BoardSection,
    seq: number
  ): Promise<ListedItem[]> {
    this.resetListMemo(seq, root);
    const cached = this.listMemoBySection.get(section);
    if (cached) return cached;
    const items = await this.loadSectionItems(root, section, seq);
    this.listMemoBySection.set(section, items);
    return items;
  }

  private async loadSectionItems(
    root: vscode.Uri,
    section: BoardSection,
    seq: number
  ): Promise<ListedItem[]> {
    if (section === 'proposals-open') return listProposalItems(root);
    if (section === 'proposals-rejected') return listRejectedProposalItems(root);
    const open = await this.loadOpenTasksCached(root, seq);
    if (section === 'approvals') return open.filter((item) => item.needsApproval);
    if (section === 'blocked') return open.filter((item) => isPausedBlockedTask(item));
    if (section === 'blockers') return open.filter((item) => isActiveBlockerTask(item));
    if (section === 'backlog' || section === 'in-progress') {
      return open.filter((item) => showsInWorkflowColumn(item, section));
    }
    const stored = await listTaskItems(root, section);
    return annotateBlocking(stored, open);
  }

  private async loadOpenTasksCached(root: vscode.Uri, seq: number): Promise<ListedItem[]> {
    this.resetListMemo(seq, root);
    if (this.listMemoOpen) return this.listMemoOpen;
    const [backlog, inProgress] = await Promise.all([
      listTaskItems(root, 'backlog'),
      listTaskItems(root, 'in-progress')
    ]);
    const combined = [...backlog, ...inProgress];
    this.listMemoOpen = annotateBlocking(combined, combined);
    return this.listMemoOpen;
  }
}
