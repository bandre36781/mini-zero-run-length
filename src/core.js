"use strict";

/**
 * Zero Run Length Encoder.
 *
 * The format is intentionally minimal and self-describing:
 *   - A literal byte in the range 0x01..0xFF is emitted as-is.
 *   - A run of N zero bytes (N >= 1) is emitted as the marker 0x00 followed by
 *     a single length byte. The length byte holds min(N, 255); longer runs are
 *     split into multiple marker/length pairs.
 *
 * The marker byte 0x00 is unambiguous because literal zero bytes are never
 * emitted directly. This keeps the encoder stateless and the decoder a simple
 * two-state machine, at the cost of one extra byte per run and a hard cap of
 * 255 zeros per pair.
 */

export class ZeroRunLengthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ZeroRunLengthError';
  }
}

const ZERO_MARKER = 0x00;
const MAX_RUN = 255;

/**
 * Encode a Uint8Array using zero run length encoding.
 *
 * @param {Uint8Array} input
 * @returns {Uint8Array}
 */
export function encode(input) {
  if (!(input instanceof Uint8Array)) {
    throw new TypeError('encode expects a Uint8Array');
  }

  // Worst case: every byte is a zero, so each 255-byte run expands to two bytes.
  // Allocate generously and slice at the end rather than growing a list.
  const out = new Uint8Array(input.length * 2 + 1);
  let outLen = 0;
  let i = 0;

  while (i < input.length) {
    const byte = input[i];
    if (byte !== 0) {
      out[outLen++] = byte;
      i++;
      continue;
    }

    // Count the contiguous run of zeros starting at i.
    let run = 0;
    while (i < input.length && input[i] === 0 && run < MAX_RUN) {
      run++;
      i++;
    }

    out[outLen++] = ZERO_MARKER;
    out[outLen++] = run;
  }

  return out.slice(0, outLen);
}

/**
 * Decode a Uint8Array produced by encode.
 *
 * @param {Uint8Array} input
 * @returns {Uint8Array}
 */
export function decode(input) {
  if (!(input instanceof Uint8Array)) {
    throw new TypeError('decode expects a Uint8Array');
  }

  // First pass: compute the decoded length so we can allocate exactly once.
  let decodedLen = 0;
  let i = 0;
  while (i < input.length) {
    const byte = input[i];
    if (byte === ZERO_MARKER) {
      if (i + 1 >= input.length) {
        throw new ZeroRunLengthError('truncated zero run: marker without length byte');
      }
      const run = input[i + 1];
      if (run === 0) {
        throw new ZeroRunLengthError('invalid zero run length: 0');
      }
      decodedLen += run;
      i += 2;
    } else {
      decodedLen += 1;
      i += 1;
    }
  }

  const out = new Uint8Array(decodedLen);
  let outPos = 0;
  i = 0;
  while (i < input.length) {
    const byte = input[i];
    if (byte === ZERO_MARKER) {
      const run = input[i + 1];
      // No need to re-check truncation; the first pass already validated it.
      out.fill(0, outPos, outPos + run);
      outPos += run;
      i += 2;
    } else {
      out[outPos++] = byte;
      i += 1;
    }
  }

  return out;
}
