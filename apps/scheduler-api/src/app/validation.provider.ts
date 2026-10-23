import { ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';

/**
 * Validates every request body against its DTO class and hands the handler the
 * DTO instance. Unknown properties (such as a client-chosen `id`) are rejected.
 */
export const validationProvider = {
  provide: APP_PIPE,
  useValue: new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
};
