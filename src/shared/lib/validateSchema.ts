import { getDMMF } from '@prisma/internals';
import stripAnsi from 'strip-ansi';

import { parseDMMFError } from '.';

/**
 * Prisma 7 removed the datasource connection properties (`url`, `directUrl`,
 * `shadowDatabaseUrl`) from schema files — they moved to `prisma.config.ts`.
 * Users still paste Prisma <= 6 schemas containing these lines, and the
 * connection properties are irrelevant for visualization, so blank them out
 * before validation. Each matched line is replaced with an empty string
 * (the newline is kept) so error row numbers still match the editor.
 */
const stripDatasourceConnectionProps = (schemaString: string) =>
  schemaString.replace(/^(\s*)(url|directUrl|shadowDatabaseUrl)\s*=.*$/gm, '');

export async function validateSchema(schemaString: string) {
  let result = null;
  let isError = false;

  try {
    const dmmf = await getDMMF({ datamodel: stripDatasourceConnectionProps(schemaString) });

    result = dmmf.datamodel;
  } catch (err) {
    const message = stripAnsi((err as Error).message);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let errors: any;

    if (message.includes('error: ')) {
      errors = parseDMMFError(message);
    } else {
      errors = message;
    }
    isError = true;

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    result = errors;
  }

  const resultString = JSON.stringify(result);

  return { resultString, isError };
}
