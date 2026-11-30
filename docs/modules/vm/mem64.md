# mem64

`PG` specifies sparse-memory page size. `RvMemory` describes the address-space access contract; `Mem64` materialises pages on demand within its virtual ceiling and resident-memory budget. Reads and writes accept bigint guest addresses; access and allocation checks prevent ranges outside the guest space from becoming host allocations.

`hostNumber` validates safe host integer conversion; `randomFill` fills validated guest memory; `readString` reads a bounded NUL-terminated guest string.

`GuestScalarReader` decodes signed, unsigned and floating-point values in guest byte order. Both sparse and canonical memory supply checked views; a missing sparse page reads as zero. Each backend retains its existing allocation and write policy.
