# err

Kernel errors carry guest-visible errno codes (`Errno`, `KErr`). `bad` throws a kernel error and `msg` formats a caught value. `requireValue` rejects a missing indexed value with EFAULT.

`withValue` applies a callback to a present value. `ensure` invokes the failure callback when a condition is false.

`indexedValue` and `mappedValue` accept explicit eager defaults. The shared checked collection contracts `fallbackValue`, `indexOr`, `mapOr`, `recordOr`, `findOr`, `popOr`, `lastOr`, `codePointOr` and `shiftOr` accept lazy defaults. They preserve present zero, false and empty strings.

`Operations` defines the typed synchronous host boundary. `probe` maps only the listed guest errors to null. `recover` and `recoverAsync` preserve Error identity across host operations, including process image replacement. The asynchronous boundary accepts a domain-specific converter for non-Error rejections. Failure callbacks run outside the protected operation.
