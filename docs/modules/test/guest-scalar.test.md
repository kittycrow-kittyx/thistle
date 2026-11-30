# Guest scalar memory regression

`src/test/guest-scalar.test.ts` registers a Bun-compatible Node test for `Mem64` scalar reads. It creates a private sparse memory instance and writes known little-endian bytes around a page boundary. Assertions cover signed 16-bit loads, unsigned 32-bit and 64-bit loads, zero-filled absent pages without allocating them, subsequent writes into that page, floating-point negative zero, and rejection of reads crossing the address limit.

The module exports no application API. Its only side effects are test registration and mutations of the test's private memory. Run it with `bun test src/test/guest-scalar.test.ts`. It checks memory semantics, not execution speed or complete operating-system lowering.
