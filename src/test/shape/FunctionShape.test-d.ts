import { expectTypeOf, test } from 'vitest';
import type { AnyShape, Shape, UnionShape } from '../../main/index.ts';
import { ArrayShape, BooleanShape, FunctionShape, NumberShape, PromiseShape, StringShape } from '../../main/index.ts';

const functionShape = new FunctionShape(new ArrayShape<[], null>([], null), null, null);

const booleanFunctionShape = new FunctionShape(
  new ArrayShape<[BooleanShape], null>([new BooleanShape()], null),
  null,
  null
);

const convertFunctionShape = new FunctionShape(
  new ArrayShape<[Shape<boolean, number>], null>([new BooleanShape().convert(() => 111)], null),
  new StringShape().convert(() => true),
  new NumberShape().convert(() => 'aaa')
);

test('FunctionShape', () => {
  expectTypeOf(functionShape).toEqualTypeOf<FunctionShape<ArrayShape<[], null>, null, null>>();

  expectTypeOf(functionShape['$inferInput']).toEqualTypeOf<() => any>();

  expectTypeOf(functionShape['$inferOutput']).toEqualTypeOf<() => any>();

  expectTypeOf(functionShape.argsShape).toEqualTypeOf<ArrayShape<[], null>>();

  expectTypeOf(functionShape.returnShape).toEqualTypeOf<null>();

  expectTypeOf(functionShape.thisShape).toEqualTypeOf<null>();
});

test('arguments', () => {
  expectTypeOf(booleanFunctionShape['$inferOutput']).toEqualTypeOf<(arg: boolean) => any>();

  expectTypeOf<FunctionShape<ArrayShape<[StringShape, NumberShape], null>, null, null>['$inferOutput']>().toEqualTypeOf<
    (arg1: string, arg2: number) => any
  >();

  expectTypeOf<
    FunctionShape<ArrayShape<[StringShape, NumberShape], BooleanShape>, null, null>['$inferOutput']
  >().toEqualTypeOf<(arg1: string, arg2: number, ...args: boolean[]) => any>();

  expectTypeOf<FunctionShape<ArrayShape<[], Shape>, null, null>['$inferOutput']>().toEqualTypeOf<
    (...args: any[]) => any
  >();

  expectTypeOf<FunctionShape<ArrayShape<[], StringShape>, null, null>['$inferOutput']>().toEqualTypeOf<
    (...args: string[]) => any
  >();

  expectTypeOf<
    FunctionShape<
      UnionShape<[ArrayShape<[], StringShape>, ArrayShape<[StringShape, NumberShape], null>]>,
      null,
      null
    >['$inferOutput']
  >().toEqualTypeOf<(...args: string[] | [string, number]) => any>();

  // The input function receives outputs of argument shapes
  expectTypeOf<FunctionShape<ArrayShape<[Shape<string, number>], null>, null, null>['$inferInput']>().toEqualTypeOf<
    (arg: number) => any
  >();

  expectTypeOf<FunctionShape<ArrayShape<[Shape<string, number>], null>, null, null>['$inferOutput']>().toEqualTypeOf<
    (arg: string) => any
  >();
});

test('return', () => {
  expectTypeOf(functionShape.return(new StringShape())).toEqualTypeOf<
    FunctionShape<ArrayShape<[], null>, StringShape, null>
  >();

  expectTypeOf(functionShape.return(new StringShape())['$inferOutput']).toEqualTypeOf<() => string>();

  expectTypeOf(functionShape.return(new PromiseShape(new StringShape()))['$inferOutput']).toEqualTypeOf<
    () => Promise<string>
  >();

  // The input function returns the input of the return shape
  expectTypeOf(functionShape.return(new StringShape().convert(parseFloat))['$inferInput']).toEqualTypeOf<
    () => string
  >();

  expectTypeOf(functionShape.return(new StringShape().convert(parseFloat))['$inferOutput']).toEqualTypeOf<
    () => number
  >();

  expectTypeOf(functionShape.return(new StringShape()).return(null)['$inferOutput']).toEqualTypeOf<() => any>();
});

test('this', () => {
  expectTypeOf(functionShape.this(new StringShape())).toEqualTypeOf<
    FunctionShape<ArrayShape<[], null>, null, StringShape>
  >();

  expectTypeOf(functionShape.this(new StringShape())['$inferOutput']).toEqualTypeOf<(this: string) => any>();

  // The input function receives the output of this shape
  expectTypeOf(functionShape.this(new StringShape().convert(parseFloat))['$inferInput']).toEqualTypeOf<
    (this: number) => any
  >();

  expectTypeOf(functionShape.this(new StringShape().convert(parseFloat))['$inferOutput']).toEqualTypeOf<
    (this: string) => any
  >();
});

test('strict', () => {
  expectTypeOf(booleanFunctionShape.strict()).toEqualTypeOf<
    FunctionShape<ArrayShape<[BooleanShape], null>, null, null>
  >();
});

test('ensure', () => {
  expectTypeOf(
    convertFunctionShape.ensure(function (arg) {
      expectTypeOf(this).toEqualTypeOf<string>();
      expectTypeOf(arg).toEqualTypeOf<number>();

      return 'aaa';
    })
  ).toEqualTypeOf<(this: number, arg: boolean) => boolean>();

  // arg2 is excessive
  expectTypeOf(
    booleanFunctionShape
      .this(new NumberShape())
      .return(new StringShape())
      .ensure(function () {
        expectTypeOf(this).toEqualTypeOf<number>();

        return 'aaa';
      })
  ).not.toEqualTypeOf<(this: number, arg1: boolean, arg2: unknown) => string>();

  expectTypeOf(
    booleanFunctionShape
      .this(new NumberShape())
      .return(new StringShape())
      .ensure(function () {
        expectTypeOf(this).toEqualTypeOf<number>();

        return 'aaa';
      })
  ).toEqualTypeOf<(this: number, arg: boolean) => string>();

  expectTypeOf(
    functionShape
      .this(new NumberShape())
      .return(new StringShape())
      .ensure(function () {
        expectTypeOf(this).toEqualTypeOf<number>();

        return 'aaa';
      })
  ).toEqualTypeOf<(this: number) => string>();

  // this and the returned value are inferred from the function if they aren't constrained by shapes
  expectTypeOf(
    functionShape.return(new StringShape()).ensure(function (this: number) {
      return 'aaa';
    })
  ).toEqualTypeOf<(this: number) => string>();

  expectTypeOf(
    functionShape.ensure(function (this: number) {
      return 'aaa';
    })
  ).toEqualTypeOf<(this: number) => string>();

  expectTypeOf(functionShape.ensure(() => 111)).toEqualTypeOf<() => number>();
});

test('ensureAsync', () => {
  expectTypeOf(
    functionShape.return(new PromiseShape(new StringShape())).ensureAsync(async function () {
      return 'aaa';
    })
  ).toEqualTypeOf<() => Promise<string>>();

  expectTypeOf(
    convertFunctionShape.ensureAsync(function (arg) {
      expectTypeOf(this).toEqualTypeOf<string>();
      expectTypeOf(arg).toEqualTypeOf<number>();

      return 'aaa';
    })
  ).toEqualTypeOf<(this: number, arg: boolean) => Promise<boolean>>();

  expectTypeOf(
    convertFunctionShape.ensureAsync(async function (arg) {
      expectTypeOf(this).toEqualTypeOf<string>();
      expectTypeOf(arg).toEqualTypeOf<number>();

      return 'aaa';
    })
  ).toEqualTypeOf<(this: number, arg: boolean) => Promise<boolean>>();

  expectTypeOf(
    new FunctionShape(
      new ArrayShape<[Shape<boolean, number>], null>(
        [new BooleanShape().convertAsync(() => Promise.resolve(111))],
        null
      ),
      new StringShape().convert(() => true),
      new NumberShape().convert(() => 'aaa')
    ).ensureAsync(function (arg) {
      expectTypeOf(this).toEqualTypeOf<string>();
      expectTypeOf(arg).toEqualTypeOf<number>();

      return 'aaa';
    })
  ).toEqualTypeOf<(this: number, arg: boolean) => Promise<boolean>>();

  // arg2 is excessive
  expectTypeOf(
    booleanFunctionShape
      .this(new NumberShape())
      .return(new StringShape())
      .ensureAsync(function () {
        expectTypeOf(this).toEqualTypeOf<number>();

        return 'aaa';
      })
  ).not.toEqualTypeOf<(this: number, arg1: boolean, arg2: unknown) => Promise<string>>();

  expectTypeOf(
    booleanFunctionShape
      .this(new NumberShape())
      .return(new StringShape())
      .ensureAsync(function () {
        expectTypeOf(this).toEqualTypeOf<number>();

        return 'aaa';
      })
  ).toEqualTypeOf<(this: number, arg: boolean) => Promise<string>>();

  expectTypeOf(
    functionShape
      .this(new NumberShape())
      .return(new StringShape())
      .ensureAsync(function () {
        expectTypeOf(this).toEqualTypeOf<number>();

        return 'aaa';
      })
  ).toEqualTypeOf<(this: number) => Promise<string>>();

  // this and the returned value are inferred from the function if they aren't constrained by shapes
  expectTypeOf(
    functionShape.return(new StringShape()).ensureAsync(function (this: number) {
      return 'aaa';
    })
  ).toEqualTypeOf<(this: number) => Promise<string>>();

  expectTypeOf(
    functionShape.return(new PromiseShape(new StringShape())).ensureAsync(async function (this: number) {
      return 'aaa';
    })
  ).toEqualTypeOf<(this: number) => Promise<string>>();

  expectTypeOf(
    functionShape.ensureAsync(function (this: number) {
      return 'aaa';
    })
  ).toEqualTypeOf<(this: number) => Promise<string>>();

  expectTypeOf(
    functionShape.ensureAsync(async function () {
      return 'aaa';
    })
  ).toEqualTypeOf<() => Promise<string>>();

  expectTypeOf(functionShape.ensureAsync(() => 111)).toEqualTypeOf<() => Promise<number>>();
});

test('a function shape is assignable to a function shape of wider shapes', () => {
  expectTypeOf(booleanFunctionShape).toExtend<
    FunctionShape<Shape<readonly any[], readonly any[]>, AnyShape | null, AnyShape | null>
  >();

  expectTypeOf(convertFunctionShape).toExtend<
    FunctionShape<Shape<readonly any[], readonly any[]>, AnyShape | null, AnyShape | null>
  >();

  expectTypeOf(booleanFunctionShape).toExtend<AnyShape>();

  expectTypeOf(booleanFunctionShape).toExtend<Shape<(arg: boolean) => any>>();
});
