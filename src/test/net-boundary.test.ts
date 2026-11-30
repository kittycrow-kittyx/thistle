import assert from "node:assert/strict";
import { test } from "node:test";
import { KErr, recoverAsync } from "../core/err.js";
import { Net, NetDev, MissingNetworkDevice, netRequest } from "../net/net.js";
import { FetchDev, hostNet } from "../net/host-fetch.js";
import { createHostKernel } from "../core/host-kernel.js";
import { HostWasiRunner } from "../wasm/host-wasi.js";
import type { DReq, DRes } from "../net/net.js";

class StaticDevice extends NetDev {
  requests: DReq[] = [];
  override async req(request: DReq, _signal: AbortSignal): Promise<DRes> {
    this.requests.push(request);
    return {
      url: request.url,
      status: 200,
      text: "OK",
      hdr: { "content-type": "text/plain" },
      body: new Uint8Array([42]),
    };
  }
}

test("Thistle native kernel requires explicit network capability", async () => {
  const net = new Net();
  assert.ok(net.dev instanceof MissingNetworkDevice);
  await assert.rejects(net.req(netRequest("https://example.test/")),
    { name: "KErr", code: "ENETUNREACH" });
});

test("Thistle policy delegates to the supplied host networking device", async () => {
  const dev = new StaticDevice();
  const net = new Net(dev);
  const result = await net.req(netRequest("https://example.test/a"));
  assert.equal(result.status, 200);
  assert.deepEqual([...result.body], [42]);
  assert.equal(dev.requests.length, 1);
  const request = dev.requests[0] ?? null;
  assert.ok(request);
  assert.equal(request.method, "GET");
  assert.equal(net.rx, 1);
  assert.equal(net.calls, 1);
});

test("direct TypeScript host wiring retains FetchDev transport", () => {
  assert.ok(hostNet().dev instanceof FetchDev);
});

test("direct host kernel receives network and WASI host capabilities", () => {
  const kernel = createHostKernel();
  assert.ok(kernel.net.dev instanceof FetchDev);
  assert.ok(kernel.wasiGuest instanceof HostWasiRunner);
});

test("host recovery starts immediately, retains errno identity and never retries the failure handler", async () => {
  const denied = new KErr("EACCES");
  for (const delayed of [false, true]) {
    let started = false, handled = 0;
    const result = recoverAsync((): Promise<number> => {
      started = true;
      if (delayed) return Promise.reject(denied);
      throw denied;
    }, error => {
      handled++;
      assert.equal(error, denied);
      throw error;
    });
    assert.equal(started, true);
    await assert.rejects(result, (error: Error) => error === denied);
    assert.equal(handled, 1);
  }
  await assert.rejects(recoverAsync<number>(() => Promise.reject<number>("transport stopped"),
    error => { throw error; }, message => new KErr("EIO", message)),
    { name: "KErr", code: "EIO", message: "transport stopped" });
});
