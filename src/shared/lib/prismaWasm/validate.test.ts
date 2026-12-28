import { describe, expect, it } from 'vitest';

import { parseEngineError, stripDatasourceConnectionProps } from './validatePure';

describe('stripDatasourceConnectionProps', () => {
  it('blanks url/directUrl/shadowDatabaseUrl lines, line-preservingly', () => {
    const schema = [
      'datasource db {',
      '  provider = "postgresql"',
      '  url      = env("DATABASE_URL")',
      '  directUrl = env("DIRECT")',
      '}',
      '',
      'model User {',
      '  url      String',
      '}',
    ].join('\n');
    const result = stripDatasourceConnectionProps(schema);
    const resultLines = result.split('\n');
    const schemaLines = schema.split('\n');
    expect(resultLines.length).toBe(schemaLines.length);
    expect(resultLines[2]).toBe('');
    expect(resultLines[3]).toBe('');
    // a model FIELD named url (no '=' assignment) must survive
    expect(resultLines[7]).toBe('  url      String');
    expect(result).toContain('provider = "postgresql"');
  });

  it('leaves schemas without connection props untouched', () => {
    const schema = 'datasource db {\n  provider = "postgresql"\n}\n';
    expect(stripDatasourceConnectionProps(schema)).toBe(schema);
  });
});

describe('parseEngineError', () => {
  it('unwraps the glue JSON envelope, strips ANSI, and parses marker errors', () => {
    const ansi = '[';
    const diagnostic = `error: ${ansi}31mInvalid type.\n  -->  schema.prisma:7\n`;
    const result = parseEngineError(new Error(JSON.stringify({ error_code: 'X', message: diagnostic })));
    expect(Array.isArray(result)).toBe(true);
    expect(result as Array<{ reason: string; row: string }>).toHaveLength(1);
    const [first] = result as Array<{ reason: string; row: string }>;
    expect(first.row).toBe('7');
    expect(first.reason).toContain('Invalid type.');
  });

  it('falls back to the raw plain-text message when no markers are present', () => {
    expect(parseEngineError(new Error('plain failure'))).toBe('plain failure');
  });
});
