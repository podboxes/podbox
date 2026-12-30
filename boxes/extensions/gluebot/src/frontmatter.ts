import type { Uri } from 'vscode';

import { idFromMatterContent, titleFromMatterContent } from './frontmatterParse';

export { idFromMatterContent, titleFromMatterContent } from './frontmatterParse';

import { readText } from './workspaceIo';

export async function readTitleFromFile(fileUri: Uri, fallbackName: string): Promise<string> {
  try {
    const raw = await readText(fileUri);
    return titleFromMatterContent(raw, fallbackName);
  } catch {
    return fallbackName;
  }
}

export async function readIdFromFile(fileUri: Uri): Promise<string | undefined> {
  try {
    const raw = await readText(fileUri);
    return idFromMatterContent(raw);
  } catch {
    return undefined;
  }
}
