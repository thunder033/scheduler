import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe';

const schema = z.strictObject({
  name: z.string().min(1),
  tags: z.array(z.strictObject({ label: z.string().min(1) })),
});

function setup() {
  const pipe = new ZodValidationPipe(schema);
  const getRejection = (value: unknown) => {
    try {
      pipe.transform(value);
    } catch (error) {
      return error instanceof BadRequestException ? error : undefined;
    }
    return undefined;
  };

  return { pipe, getRejection };
}

describe('ZodValidationPipe', () => {
  it('hands on a value that matches the schema', () => {
    const { pipe } = setup();
    const value = { name: 'valid', tags: [{ label: 'one' }] };

    expect(pipe.transform(value)).toEqual(value);
  });

  it('rejects a value that does not match with a bad request', () => {
    const { getRejection } = setup();

    expect(getRejection({ name: '', tags: [] })).toBeInstanceOf(
      BadRequestException,
    );
  });

  it('describes each problem by the dotted path to the property', () => {
    const { getRejection } = setup();

    const rejection = getRejection({ name: '', tags: [{ label: '' }] });

    expect(rejection?.getResponse()).toMatchObject({
      issues: [
        { path: 'name', message: expect.any(String) },
        { path: 'tags.0.label', message: expect.any(String) },
      ],
    });
  });

  it('names a property the schema does not allow', () => {
    const { getRejection } = setup();

    const rejection = getRejection({ name: 'valid', tags: [], extra: true });

    expect(JSON.stringify(rejection?.getResponse())).toContain('extra');
  });

  it('answers in the shape of Nest errors, with a status and a message', () => {
    const { getRejection } = setup();

    const rejection = getRejection(undefined);

    expect(rejection?.getResponse()).toMatchObject({
      statusCode: rejection?.getStatus(),
      message: expect.any(String),
    });
  });
});
