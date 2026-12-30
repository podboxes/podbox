import * as vscode from 'vscode';

const AGENT_CHAT_OPEN_COMMANDS = [
  'composer.newAgentChat',
  'antigravity.newAgentChat',
  'gemini.newChat',
  'workbench.action.chat.open'
];

/** Opens the IDE's agent chat / composer and pastes the prompt. */
export async function openCursorAgentChat(prompt: string): Promise<boolean> {
  const previous = await vscode.env.clipboard.readText();
  await vscode.env.clipboard.writeText(prompt);
  try {
    let allCommands: string[] = [];
    try {
      allCommands = await vscode.commands.getCommands(true);
    } catch {
      allCommands = [];
    }
    const available = new Set(allCommands);
    const targetCmd =
      AGENT_CHAT_OPEN_COMMANDS.find((cmd) => available.has(cmd)) ?? 'composer.newAgentChat';
    await vscode.commands.executeCommand(targetCmd);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await vscode.commands.executeCommand('editor.action.clipboardPasteAction');
    return true;
  } catch {
    return false;
  } finally {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await vscode.env.clipboard.writeText(previous);
  }
}

export async function deliverAgentPrompt(prompt: string, successLabel: string): Promise<void> {
  const opened = await openCursorAgentChat(prompt);
  if (opened) {
    void vscode.window.showInformationMessage(`${successLabel} Prompt is in a new Agent chat.`);
    return;
  }
  await vscode.env.clipboard.writeText(prompt);
  void vscode.window.showWarningMessage(
    `${successLabel} Could not open an Agent chat automatically. Prompt is on the clipboard — open a new Agent chat and paste.`
  );
}
