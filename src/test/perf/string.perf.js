import * as valita from '@badrap/valita';
import { Ajv } from 'ajv';
import * as myzod from 'myzod';
import { describe, measure, test } from 'toofast';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('string()', () => {
  describe('"aaa"', () => {
    const nextValue = createInputs(() => 'aaa');

    test('Ajv', () => {
      const validate = new Ajv().compile({
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'string',
      });

      measure(() => validate(nextValue()));
    });

    test('zod', () => {
      const type = zod.string();

      measure(() => type.parse(nextValue()));
    });

    test('zod aot', () => {
      const type = zod.compile(zod.string());

      measure(() => type.parse(nextValue()));
    });

    test('myzod', () => {
      const type = myzod.string();

      measure(() => type.parse(nextValue()));
    });

    test('valita', () => {
      const type = valita.string();

      measure(() => type.parse(nextValue()));
    });

    test('doubter', () => {
      const shape = doubter.string();

      measure(() => shape.parse(nextValue()));
    });
  });

  describe('111', () => {
    const nextValue = createInputs(() => 111);

    test('Ajv', () => {
      const validate = new Ajv().compile({
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'string',
      });

      measure(() => validate(nextValue()));
    });

    test('zod', () => {
      const type = zod.string();

      measure(() => type.safeParse(nextValue()));
    });

    test('zod aot', () => {
      const type = zod.compile(zod.string());

      measure(() => type.safeParse(nextValue()));
    });

    test('myzod', () => {
      const type = myzod.string();

      measure(() => type.try(nextValue()));
    });

    test('valita', () => {
      const type = valita.string();

      measure(() => type.try(nextValue()).issues);
    });

    test('doubter', () => {
      const shape = doubter.string();

      measure(() => shape.try(nextValue()));
    });
  });
});

describe('string().min(3)', () => {
  const createTests = createValue => {
    const nextValue = createInputs(createValue);

    test('Ajv', () => {
      const validate = new Ajv().compile({
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'string',
        minLength: 3,
      });

      measure(() => validate(nextValue()));
    });

    test('zod', () => {
      const type = zod.string().min(3);

      measure(() => type.parse(nextValue()));
    });

    test('zod aot', () => {
      const type = zod.compile(zod.string().min(3));

      measure(() => type.parse(nextValue()));
    });

    test('myzod', () => {
      const type = myzod.string().min(3);

      measure(() => type.parse(nextValue()));
    });

    test('valita', () => {
      const type = valita.string().assert(v => v.length >= 3);

      measure(() => type.parse(nextValue()));
    });

    test('doubter', () => {
      const shape = doubter.string().min(3);

      measure(() => shape.parse(nextValue()));
    });
  };

  describe('"aaa"', () => createTests(() => 'aaa'));

  describe('"aaaa"', () => createTests(() => 'aaaa'));
});

describe('string().min(3).max(3)', () => {
  const createTests = (createValue, isValid) => {
    const nextValue = createInputs(createValue);

    test('Ajv', () => {
      const validate = new Ajv().compile({
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'string',
        minLength: 3,
        maxLength: 3,
      });

      measure(() => validate(nextValue()));
    });

    test('zod', () => {
      const type = zod.string().min(3).max(3);

      measure(isValid ? () => type.parse(nextValue()) : () => type.safeParse(nextValue()));
    });

    test('zod aot', () => {
      const type = zod.compile(zod.string().min(3).max(3));

      measure(isValid ? () => type.parse(nextValue()) : () => type.safeParse(nextValue()));
    });

    test('myzod', () => {
      const type = myzod.string().min(3).max(3);

      measure(isValid ? () => type.parse(nextValue()) : () => type.try(nextValue()));
    });

    test('valita', () => {
      const type = valita
        .string()
        .assert(v => v.length >= 3)
        .assert(v => v.length <= 3);

      measure(isValid ? () => type.parse(nextValue()) : () => type.try(nextValue()).issues);
    });

    test('doubter', () => {
      const shape = doubter.string().min(3).max(3);

      measure(isValid ? () => shape.parse(nextValue()) : () => shape.try(nextValue()));
    });
  };

  describe('"aaa"', () => createTests(() => 'aaa', true));

  describe('"aaaa"', () => createTests(() => 'aaaa', false));
});

describe('string().coerce()', () => {
  const createTests = createValue => {
    const nextValue = createInputs(createValue);

    test('zod', () => {
      const type = zod.coerce.string();

      measure(() => type.parse(nextValue()));
    });

    test('doubter', () => {
      const shape = doubter.string().coerce();

      measure(() => shape.parse(nextValue()));
    });
  };

  describe('"aaa"', () => createTests(() => 'aaa'));

  describe('111', () => createTests(() => 111));

  describe('new String("aaa")', () => createTests(() => new String('aaa')));
});

describe('string().optional()', () => {
  const nextValue = createInputs(() => 'aaa');

  test('zod', () => {
    const type = zod.string().optional();

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.string().optional());

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.string().optional();

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.string().optional();

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.string().optional();

    measure(() => shape.parse(nextValue()));
  });
});

describe('string().to(string())', () => {
  const nextValue = createInputs(() => 'aaa');

  test('zod', () => {
    const type = zod.string().pipe(zod.string());

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.string().pipe(zod.string()));

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.string().to(doubter.string());

    measure(() => shape.parse(nextValue()));
  });
});

describe('string().convert(() => 111)', () => {
  const nextValue = createInputs(() => 'aaa');

  test('zod', () => {
    const type = zod.string().transform(() => 111);

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.string().transform(() => 111));

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.string().map(() => 111);

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.string().map(() => 111);

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.string().convert(() => 111);

    measure(() => shape.parse(nextValue()));
  });
});

describe('string().catch("foo")', () => {
  const createTests = createValue => {
    const nextValue = createInputs(createValue);

    test('zod', () => {
      const type = zod.string().catch('foo');

      measure(() => type.parse(nextValue()));
    });

    test('zod aot', () => {
      const type = zod.compile(zod.string().catch('foo'));

      measure(() => type.parse(nextValue()));
    });

    test('doubter', () => {
      const shape = doubter.string().catch('foo');

      measure(() => shape.parse(nextValue()));
    });
  };

  describe('"aaa"', () => createTests(() => 'aaa'));

  describe('111', () => createTests(() => 111));
});
