import type { Uri } from 'vscode';

import { findLanesFileUri } from './boardPaths';
import { DEFAULT_LANES, parseLanesContent } from './plannerCore';
import { readText } from './workspaceIo';

export const FALLBACK_BOARD_LANES: readonly string[] = DEFAULT_LANES;

export async function loadBoardLanes(boardRoot: Uri): Promise<string[]> {
  const lanesUri = await findLanesFileUri(boardRoot);
  if (!lanesUri) return [...DEFAULT_LANES];
  try {
    const raw = await readText(lanesUri);
    const parsed = parseLanesContent(raw);
    return parsed.length > 0 ? parsed : [...DEFAULT_LANES];
  } catch {
    return [...DEFAULT_LANES];
  }
}
