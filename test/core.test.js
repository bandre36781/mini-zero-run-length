import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, ZeroRunLengthError } from '../src/index.js';

function roundtrip(bytes) {
  return decode(encode(bytes));
}

function u8(...values) {
  return Uint8Array.from(values);
}

test('empty input encodes to empty output and round-trips', () => {
  const encoded = encode(new Uint8Array(0));
  assert.deepEqual(encoded, new Uint8Array(0));
  assert.deepEqual(decode(encoded), new Uint8Array(0));
});

test('literal non-zero bytes pass through unchanged', () => {
  const input = u8(1, 2, 3, 255);
  assert.deepEqual(encode(input), input);
  assert.deepEqual(roundtrip(input), input);
});

test('a single zero becomes marker plus count one', () => {
  const input = u8(0);
  assert.deepEqual(encode(input), u8(0x00, 0x01));
  assert.deepEqual(roundtrip(input), input);
});

test('a short run of zeros is encoded as one pair', () => {
  const input = u8(7, 0, 0, 0, 9);
  assert.deepEqual(encode(input), u8(7, 0x00, 0x03, 9));
  assert.deepEqual(roundtrip(input), input);
});

test('a run of exactly 255 zeros fits in one pair', () => {
  const input = new Uint8Array(255);
  assert.deepEqual(encode(input), u8(0x00, 0xff));
  assert.deepEqual(roundtrip(input), input);
});

test('a run of 256 zeros splits into two pairs', () => {
  const input = new Uint8Array(256);
  assert.deepEqual(encode(input), u8(0x00, 0xff, 0x00, 0x01));
  assert.deepEqual(roundtrip(input), input);
});

test('a long run of 1000 zeros splits into four pairs', () => {
  const input = new Uint8Array(1000);
  assert.deepEqual(encode(input), u8(0x00, 0xff, 0x00, 0xff, 0x00, 0xff, 0x00, 0xeb));
  assert.deepEqual(roundtrip(input), input);
});

test('zeros at the start and end are handled', () => {
  const input = u8(0, 0, 5, 0);
  assert.deepEqual(encode(input), u8(0x00, 0x02, 5, 0x00, 0x01));
  assert.deepEqual(roundtrip(input), input);
});

test('decode rejects a trailing marker with no length byte', () => {
  assert.throws(() => decode(u8(1, 0x00)), ZeroRunLengthError);
});

test('decode rejects a zero run length of zero', () => {
  assert.throws(() => decode(u8(0x00, 0x00)), ZeroRunLengthError);
});

test('encode and decode reject non-Uint8Array arguments', () => {
  assert.throws(() => encode([1, 2, 3]), TypeError);
  assert.throws(() => decode('nope'), TypeError);
});

test('a round-trip through a mixed buffer preserves every byte', () => {
  const input = u8(0, 0, 1, 0, 2, 0, 0, 0, 3, 0, 4, 0, 0, 5);
  assert.deepEqual(roundtrip(input), input);
});
