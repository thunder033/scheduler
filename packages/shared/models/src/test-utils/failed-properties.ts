import type { z } from 'zod';

/**
 * The names of the top-level properties that make a payload fail the schema, in
 * order of appearance. A top-level key the schema does not recognize counts as
 * a failed property too. Empty when the payload is valid.
 */
export function failedProperties(
  schema: z.ZodType,
  payload: unknown,
): string[] {
  const result = schema.safeParse(payload);
  if (result.success) {
    return [];
  }

  const names = result.error.issues.flatMap((issue) => {
    if (issue.path.length > 0) {
      return [String(issue.path[0])];
    }
    return issue.code === 'unrecognized_keys' ? issue.keys : [];
  });
  return [...new Set(names)];
}
