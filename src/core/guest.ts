import type { Operations } from "../../thistle-asm/outcome.js";
import { fallbackValue } from "./err.js";
import type { App } from "../apps/base.js";
import type { Kern } from "./kernel.js";
import type { Proc } from "./proc.js";
import { recover, bad, KErr, requireValue, indexedValue } from "./err.js";
import { Sys } from "./sys.js";
import { Exe, codec, isExe } from "../../thistle-asm/fmt.js";
import { Vm } from "../vm/vm.js";
import { Rv64 } from "../vm/rv64.js";
import { Vm64 } from "../vm/vm64.js";

function isWasm(bin: Uint8Array): boolean {
  return bin.length >= 4 && new DataView(bin.buffer, bin.byteOffset, bin.byteLength).getUint32(0) === 0x0061736d;
}

function decodeExecutable(operations: Operations, path: string, bin: Uint8Array): Exe {
  return recover(operations, () => {
    const image = codec.unpack(bin);
    return image instanceof Exe ? image : bad("ENOEXEC", `${path}: not an executable`);
  }, error => bad("ENOEXEC", `${path}: ${error.message}`));
}

export function validateExecutable(operations: Operations, apps: ReadonlyMap<string, App>, path: string, bin: Uint8Array): void {
  // The guest image must have a supported format and an available interpreter before exec changes credentials.
  if (isWasm(bin)) return;

  if (isExe(bin)) { decodeExecutable(operations, path, bin); return; }

  const source = new TextDecoder().decode(bin);
  const app = /^#!thistle:([^\n]+)\n/.exec(source);

  if (app && !apps.has(requireValue(indexedValue(app, 1), "app[1]"))) bad("ENOEXEC", `${path}: missing app ${indexedValue(app, 1, "")}`);
  if (app) return;

  const shell = source.startsWith("#!/bin/thsh\n") || source.startsWith("#!/bin/sh\n");
  if (shell && !apps.has("thsh")) bad("ENOEXEC", "shell is not installed");
  if (shell) return;

  bad("ENOEXEC", `${path}: unknown executable format`);
}

export function executeImage(kernel: Kern, p: Proc, path: string, bin: Uint8Array, argv: string[]): Promise<number> {
  const sys = new Sys(kernel, p);
  const wasm = isWasm(bin);
  if (wasm && !kernel.wasiGuest) throw new KErr("ENOSYS", "WebAssembly guest runner was not provided by the host");
  if (wasm && kernel.wasiGuest) return kernel.wasiGuest.run(sys, bin, [path, ...argv]);
  if (isExe(bin)) return executeNative(sys, path, bin, argv);
  const src = new TextDecoder().decode(bin);
  const m = /^#!thistle:([^\n]+)\n/.exec(src);
  if (m) {
    const app = fallbackValue(kernel.apps.get(requireValue(indexedValue(m, 1), "m[1]")), () => bad("ENOEXEC", `${path}: missing app ${indexedValue(m, 1, "")}`));
    return argv.includes("--help") ? app.help(sys) : app.run(sys, argv);
  }
  if (src.startsWith("#!/bin/thsh\n") || src.startsWith("#!/bin/sh\n")) {
    const app = fallbackValue(kernel.apps.get("thsh"), () => bad("ENOEXEC", "shell is not installed"));
    return app.run(sys, [path, ...argv]);
  }
  return bad("ENOEXEC", `${path}: unknown executable format`);
}

function executeNative(sys: Sys, path: string, bin: Uint8Array, argv: string[]): Promise<number> {
  const x = decodeExecutable(sys.k.operations, path, bin);
  if (x.machine === "thistle64" && x.isa === "rv64gc") return new Rv64(sys).run(x, [path, ...argv], bin);
  return x.machine === "thistle64" ? new Vm64(sys).run(x, [path, ...argv]) : new Vm(sys).run(x, [path, ...argv]);
}

