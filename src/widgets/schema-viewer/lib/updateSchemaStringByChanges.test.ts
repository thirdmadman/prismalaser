import { describe, expect, it } from 'vitest';

import { updateSchemaStringByChanges } from './updateSchemaStringByChanges';
import type { NodeChange } from '@xyflow/react';

const SCHEMA_WITH_COMMENT = [
  'datasource db {',
  '  provider = "postgresql"',
  '}',
  '',
  '/// @Prismalaser.position(x: 1, y: 2)',
  'model User {',
  '  id Int @id',
  '}',
].join('\n');

describe('updateSchemaStringByChanges', () => {
  it('rewrites an existing position comment in place', () => {
    const changes = [{ type: 'position', id: 'User', position: { x: 150, y: 250 } }] as Array<NodeChange>;
    const result = updateSchemaStringByChanges(SCHEMA_WITH_COMMENT, changes);
    expect(result).toContain('/// @Prismalaser.position(x:150, y:250)');
    expect(result).not.toContain('x: 1, y: 2');
  });

  it('ignores non-position changes', () => {
    const changes = [{ type: 'select', id: 'User', selected: true }] as Array<NodeChange>;
    expect(updateSchemaStringByChanges(SCHEMA_WITH_COMMENT, changes)).toBe(SCHEMA_WITH_COMMENT);
  });

  it('ignores changes for nodes absent from the schema', () => {
    const changes = [{ type: 'position', id: 'Ghost', position: { x: 10, y: 10 } }] as Array<NodeChange>;
    expect(updateSchemaStringByChanges(SCHEMA_WITH_COMMENT, changes)).toBe(SCHEMA_WITH_COMMENT);
  });

  it('returns the source unchanged for empty input', () => {
    expect(updateSchemaStringByChanges(SCHEMA_WITH_COMMENT, null)).toBe(SCHEMA_WITH_COMMENT);
    expect(updateSchemaStringByChanges(SCHEMA_WITH_COMMENT, [])).toBe(SCHEMA_WITH_COMMENT);
    expect(
      updateSchemaStringByChanges('', [{ type: 'position', id: 'User', position: { x: 1, y: 1 } }] as Array<NodeChange>)
    ).toBe('');
  });

  // CURRENT BEHAVIOR, pinned deliberately: the guard `!position?.x || !position.y`
  // treats 0 as "no position", so a drag ending exactly on 0 does not rewrite the
  // comment. Do not "fix" this test by expectation — fix the code AND the test
  // together if zero-positions ever become meaningful.
  it('skips positions with a 0 coordinate (current behavior)', () => {
    const changes = [{ type: 'position', id: 'User', position: { x: 0, y: 250 } }] as Array<NodeChange>;
    expect(updateSchemaStringByChanges(SCHEMA_WITH_COMMENT, changes)).toBe(SCHEMA_WITH_COMMENT);
  });
});
