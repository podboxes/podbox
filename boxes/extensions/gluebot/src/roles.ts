export interface GluebotRole {
  id: 'scout' | 'pm' | 'supervisor' | 'build' | 'review' | 'architect';
  label: string;
  description: string;
}

export const GLUEBOT_ROLES: readonly GluebotRole[] = [
  {
    id: 'scout',
    label: 'Scout',
    description: 'Read-only scan for enhancements or defects; files PROP-* proposals.'
  },
  {
    id: 'pm',
    label: 'PM',
    description: 'Triages open proposals into backlog tasks, rejections, or deferrals.'
  },
  {
    id: 'supervisor',
    label: 'Supervisor',
    description: 'Picks highest-priority eligible lane, claims up to 8 tasks, fans out builders.'
  },
  {
    id: 'build',
    label: 'Build',
    description: 'Implements one locked task strictly to its Definition of Done.'
  },
  {
    id: 'review',
    label: 'Review',
    description: 'Adversarial verification of a diff or completed batch.'
  },
  {
    id: 'architect',
    label: 'Architect',
    description: 'Runs one bounded cycle: scout -> pm -> supervisor -> review.'
  }
] as const;

export function buildRolePrompt(roleId: GluebotRole['id'], focus?: string): string {
  const focusLine = focus?.trim() ? `\nFocus: ${focus.trim()}` : '';
  return `Use the gluebot \`${roleId}\` MCP prompt / skill (or run \`gluebot prompt ${roleId}\`).${focusLine}`;
}
