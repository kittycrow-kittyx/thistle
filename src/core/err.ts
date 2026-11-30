export type Errno =
  | "EACCES" | "EAGAIN" | "EBADF" | "EBUSY" | "ECHILD" | "EEXIST"
  | "EXDEV" | "EFAULT" | "EFBIG" | "EINTR" | "EINVAL" | "EIO" | "EISDIR" | "ELOOP" | "EMFILE"
  | "ENAMETOOLONG" | "ENFILE" | "ENOENT" | "ENOEXEC" | "ENOMEM"
  | "ENETUNREACH" | "ENOSPC" | "ENOSYS" | "ENOTDIR" | "ENOTEMPTY" | "ENOTSUP"
  | "EPERM" | "EPIPE" | "ESPIPE" | "EPROTO" | "ERANGE" | "EROFS" | "ESRCH" | "ETIMEDOUT";

export class KErr extends Error {
  constructor(public readonly code: Errno, msg: string = code) {
    super(msg);
    this.name = "KErr";
  }
}

export const bad = (code: Errno, msg: string = code): never => {
  throw new KErr(code, msg);
};

export const msg = (e: Error | string): string => {
  if (e instanceof KErr) return `${e.code}: ${e.message}`;
  return e instanceof Error ? e.message : String(e);
};

/** Evaluate a fallback only for null or undefined, without re-reading the source. */
export function fallbackValue<T, F>(value: T, fallback: () => F): NonNullable<T> | F {
  return value == null ? fallback() : value;
}

/** Read a required indexed value without hiding an invalid index or missing entry. */
export function requireValue<T>(value: T | null, expression: string): T {
  if (value === null) throw new KErr("EFAULT", `missing value: ${expression}`);
  return value;
}

/** Read an optional array slot with an explicit missing-value result. */
export function indexedValue<T>(values: ArrayLike<T>, index: number): T | null;
export function indexedValue<T, F>(values: ArrayLike<T>, index: number, fallback: F): T | F;
export function indexedValue<T, F>(values: ArrayLike<T>, index: number, fallback: F | null = null): T | F | null {
  return fallbackValue(values[index], () => fallback);
}

/** Read an optional map entry with an explicit missing-value result. */
export function mappedValue<K, V>(values: ReadonlyMap<K, V>, key: K): V | null;
export function mappedValue<K, V, F>(values: ReadonlyMap<K, V>, key: K, fallback: F): V | F;
export function mappedValue<K, V, F>(values: ReadonlyMap<K, V>, key: K, fallback: F | null = null): V | F | null {
  return fallbackValue(values.get(key), () => fallback);
}

/** Apply an operation only when its input is present. */
export function withValue<T, R>(value: T | null, use: (value: T) => R): R | null {
  if (value === null) return null;
  return use(value);
}

/** Enforce an invariant while preserving control-flow narrowing and lazy errors. */
export function ensure<T>(condition: T, failure: () => never): asserts condition {
  if (!condition) failure();
}

/** Probe an operation that permits specific guest errno results. Unexpected failures propagate. */
export function probe<T>(operation: () => T, allowed: readonly Errno[]): T | null {
  return recover(operation, error => {
    if (error instanceof KErr && allowed.includes(error.code)) return null;
    throw error;
  });
}

/** Normalise exceptions at synchronous host boundaries, preserving kernel error identities. */
export function recover<T>(operation: () => T, failure: (error: Error) => T): T {
  try { return operation(); }
  catch (reason) { return failure(reason instanceof Error ? reason : new Error(typeof reason === "string" ? reason : "non-Error host failure", { cause: reason })); }
}

/** Start immediately; the async return converts a synchronous throw into a rejection. */
async function startHostOperation<T>(operation: () => Promise<T>): Promise<T> {
  return operation();
}

/** Translate both immediate throws and delayed rejections at the same host boundary. */
export function recoverAsync<T>(operation: () => Promise<T>, failure: (error: Error) => T | Promise<T>, foreign: (message: string) => Error = message => new Error(message)): Promise<T> {
  return startHostOperation(operation).catch(<Reason>(reason: Reason) =>
    failure(reason instanceof Error ? reason : foreign(String(reason))));
}
