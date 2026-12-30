import { describe, expect, test } from 'bun:test';

import {
  applyBoardFilters,
  compareByPriorityThenId,
  formatId,
  isActiveBlockerTask,
  isPausedBlockedTask,
  normalizeCategory,
  normalizePriority,
  parseIdNumber,
  parseLanesContent,
  showsInWorkflowColumn,
  slugify,
  validateProposalForm
} from './plannerCore';
import { buildRolePrompt, GLUEBOT_ROLES } from './roles';

describe('plannerCore', () => {
  test('normalizes priorities and categories', () => {
    expect(normalizePriority('HIGH')).toBe('high');
    expect(normalizePriority('unknown')).toBe('normal');
    expect(normalizeCategory('defect')).toBe('defect');
    expect(normalizeCategory('bug')).toBe('defect');
    expect(normalizeCategory('enhancement')).toBe('enhancement');
    expect(normalizeCategory('other')).toBeUndefined();
  });

  test('sorts by priority rank then numeric id', () => {
    const items = [
      { priority: 'low' as const, id: 'TASK-001' },
      { priority: 'critical' as const, id: 'TASK-010' },
      { priority: 'high' as const, id: 'TASK-002' },
      { priority: 'critical' as const, id: 'TASK-002' }
    ];
    const sorted = [...items].sort(compareByPriorityThenId);
    expect(sorted.map((i) => `${i.priority}:${i.id}`)).toEqual([
      'critical:TASK-002',
      'critical:TASK-010',
      'high:TASK-002',
      'low:TASK-001'
    ]);
  });

  test('filters board items', () => {
    const items = [
      { priority: 'high' as const, category: 'defect' as const, lane: 'core' },
      { priority: 'normal' as const, category: 'enhancement' as const, lane: 'ui' }
    ];
    expect(applyBoardFilters(items, { priority: 'high', category: null, lane: null })).toHaveLength(1);
    expect(applyBoardFilters(items, { priority: null, category: 'defect', lane: 'core' })).toHaveLength(1);
    expect(applyBoardFilters(items, { priority: null, category: null, lane: 'infra' })).toHaveLength(0);
  });

  test('classifies blocked, active blocker, and workflow column tasks', () => {
    const blocked = { blockedBy: ['TASK-001'], blockingCount: 0, home: 'backlog' };
    const blocker = { blockedBy: [], blockingCount: 2, home: 'backlog' };
    const plain = { blockedBy: [], blockingCount: 0, home: 'backlog' };
    expect(isPausedBlockedTask(blocked)).toBe(true);
    expect(isActiveBlockerTask(blocker)).toBe(true);
    expect(showsInWorkflowColumn(plain, 'backlog')).toBe(true);
    expect(showsInWorkflowColumn(blocked, 'backlog')).toBe(false);
    expect(showsInWorkflowColumn(blocker, 'backlog')).toBe(false);
  });

  test('parses lanes, ids, slugs, and validates proposal form', () => {
    expect(parseLanesContent('# Lanes\n- core\n- ui-2\n- BadSlug\n- core\n')).toEqual(['core', 'ui-2']);
    expect(formatId('TASK', 7)).toBe('TASK-007');
    expect(parseIdNumber('PROP-042-my-slug.md', 'PROP')).toBe(42);
    expect(slugify('Fix: Empty Config! (v2)')).toBe('fix-empty-config-v2');
    expect(
      validateProposalForm({
        title: '',
        category: 'defect',
        priority: 'high',
        suggestedLane: 'core',
        evidence: 'x',
        proposedImprovement: '',
        suggestedScope: '',
        filesInvolved: '',
        duplicateCheck: ''
      })
    ).toBe('Title is required.');
  });

  test('builds prompts for all 6 gluebot roles', () => {
    expect(GLUEBOT_ROLES.map((r) => r.id)).toEqual([
      'scout',
      'pm',
      'supervisor',
      'build',
      'review',
      'architect'
    ]);
    expect(buildRolePrompt('pm', 'triage defects')).toContain('`pm`');
    expect(buildRolePrompt('pm', 'triage defects')).toContain('triage defects');
  });
});
