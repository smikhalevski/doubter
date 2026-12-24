import { Type } from '../Type.js';

// Inputs of shapes that accept a single type. Arrays are shared, since inputs of a shape are frozen

export const unknownInputs: readonly unknown[] = Object.freeze([Type.UNKNOWN]);

export const arrayInputs: readonly unknown[] = Object.freeze([Type.ARRAY]);

export const bigintInputs: readonly unknown[] = Object.freeze([Type.BIGINT]);

export const booleanInputs: readonly unknown[] = Object.freeze([Type.BOOLEAN]);

export const dateInputs: readonly unknown[] = Object.freeze([Type.DATE]);

export const functionInputs: readonly unknown[] = Object.freeze([Type.FUNCTION]);

export const mapInputs: readonly unknown[] = Object.freeze([Type.MAP]);

export const numberInputs: readonly unknown[] = Object.freeze([Type.NUMBER]);

export const objectInputs: readonly unknown[] = Object.freeze([Type.OBJECT]);

export const promiseInputs: readonly unknown[] = Object.freeze([Type.PROMISE]);

export const setInputs: readonly unknown[] = Object.freeze([Type.SET]);

export const stringInputs: readonly unknown[] = Object.freeze([Type.STRING]);

export const symbolInputs: readonly unknown[] = Object.freeze([Type.SYMBOL]);
