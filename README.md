# mini-zero-run-length

A tiny zero run length encoder for `Uint8Array` buffers: it replaces runs of zero bytes with a `0x00` marker followed by a single length byte.

```js
import { encode, decode, ZeroRunLengthError } from './src/index.js';

const input = Uint8Array.from([0, 0, 0, 7, 0, 0]);
const packed = encode(input);
// Uint8Array [ 0, 3, 7, 0, 2 ]

const restored = decode(packed);
// Uint8Array [ 0, 0, 0, 7, 0, 0 ]

try {
  decode(Uint8Array.from([0]));
} catch (err) {
  if (err instanceof ZeroRunLengthError) {
    // malformed stream: marker with no length byte
  }
}
```

## Why this exists

Sparse byte buffers show up in practice as mostly-zero payloads: fixed-width records with unused fields, padded framebuffers, sparse index tables. Storing them verbatim wastes space. General-purpose compressors handle them, but they bring a whole codec, a stream format, and a dependency budget. This library is the smallest useful thing: one marker byte, one length byte, no tables, no headers, no configuration.

The trade-off is deliberate. A run costs one extra byte (the marker), and a single run cannot exceed 255 zeros, so long runs are split into consecutive pairs. That keeps the decoder a two-state machine and the format trivial to reason about. If you need better ratios, reach for a real compressor; if you need a format you can re-implement in ten lines on the other side of a wire, this is it.

## API

- `encode(input: Uint8Array): Uint8Array` — compress a buffer. Throws `TypeError` if `input` is not a `Uint8Array`.
- `decode(input: Uint8Array): Uint8Array` — decompress a buffer produced by `encode`. Throws `TypeError` for the wrong input type, and `ZeroRunLengthError` for malformed streams.
- `ZeroRunLengthError` — the error class thrown by `decode` when a stream is truncated or contains an invalid run length.

## The awkward edge

A run of zero bytes is capped at 255 per marker pair, so a buffer of 256 zeros encodes as four bytes: `00 ff 00 01`. Any decoder you write against this format must loop over marker pairs rather than assuming one pair per run. The encoder never emits a length byte of `0`, and `decode` treats that as malformed rather than as an empty run.
