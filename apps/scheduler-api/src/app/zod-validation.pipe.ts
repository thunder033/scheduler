import { BadRequestException, HttpStatus, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

const VALIDATION_FAILED_MESSAGE = 'Validation failed';
const BAD_REQUEST_ERROR = 'Bad Request';
const PATH_SEPARATOR = '.';

/**
 * Validates a request value against a Zod schema and hands the handler the
 * parsed result. A value that does not match answers 400 with one issue per
 * problem, each with the dotted path to the property and a message.
 */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<
  unknown,
  z.infer<T>
> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        error: BAD_REQUEST_ERROR,
        message: VALIDATION_FAILED_MESSAGE,
        issues: result.error.issues.map((issue) => ({
          path: issue.path.map(String).join(PATH_SEPARATOR),
          message: issue.message,
        })),
      });
    }
    return result.data;
  }
}
