import { describe, expect, it } from 'vitest';

import { stripSchemaMarkers } from './schemaDocumentation';

describe('stripSchemaMarkers', () => {
  it('returns undefined for missing or empty documentation', () => {
    expect(stripSchemaMarkers(undefined)).toBeUndefined();
    expect(stripSchemaMarkers('')).toBeUndefined();
    expect(stripSchemaMarkers('   \n  ')).toBeUndefined();
  });

  it('returns undefined when only Prismalaser markers remain', () => {
    expect(stripSchemaMarkers('@Prismalaser.position(x: 10, y: 20)')).toBeUndefined();
    expect(stripSchemaMarkers('@Prismalaser.position(x: 10, y: 20)\n')).toBeUndefined();
    expect(stripSchemaMarkers('/// @Prismalaser.position(x: 10, y: 20)')).toBeUndefined();
  });

  it('keeps the human text and drops marker lines, preserving order and newlines', () => {
    expect(stripSchemaMarkers('The user model\n@Prismalaser.position(x: 10, y: 20)')).toBe('The user model');
    expect(stripSchemaMarkers('The user model\nmore docs')).toBe('The user model\nmore docs');
    expect(stripSchemaMarkers('@Prismalaser.position(x: 0, y: 0)\nThe user model')).toBe('The user model');
  });

  it('tolerates /// prefixes and surrounding whitespace on marker lines', () => {
    expect(stripSchemaMarkers('/// @Prismalaser.position(x: 1, y: 2)\nDocs')).toBe('Docs');
    expect(stripSchemaMarkers('  ///@Prismalaser.position(x: 1, y: 2)  \nDocs')).toBe('Docs');
  });

  it('does not strip unrelated @ tags', () => {
    expect(stripSchemaMarkers('See @seeAlso somewhere\n@Prismalaser.position(x: 1, y: 2)')).toBe(
      'See @seeAlso somewhere'
    );
  });
});
