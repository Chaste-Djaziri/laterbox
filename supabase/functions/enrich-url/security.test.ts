import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import { handler, parseAndValidateUrl, resolveAndValidateHost } from "./index.ts";

Deno.test("rejects non-public destinations and unsafe URL syntax before fetching", () => {
  for (const url of [
    "file:///etc/example", "http://localhost", "https://localhost.",
    "http://127.0.0.1", "http://10.0.0.1", "http://169.254.169.254",
    "http://[::1]", "http://[::ffff:7f00:1]", "http://[fc00::1]",
    "http://example.com:8080", "https://user:pass@example.com",
    "https://metadata.google.internal",
  ]) {
    let blocked = false;
    try { parseAndValidateUrl(url); } catch { blocked = true; }
    assert(blocked, `Expected blocked URL: ${url}`);
  }
  assertEquals(parseAndValidateUrl("https://example.com/page").hostname, "example.com");
});

Deno.test("DNS validation fails closed for failed, empty, and mixed public/private answers", async () => {
  await assertRejects(() => resolveAndValidateHost("example.com", async () => { throw new Error("Resolver unavailable"); }));
  await assertRejects(() => resolveAndValidateHost("example.com", async () => []));
  await assertRejects(() => resolveAndValidateHost("example.com", async (_host, family) => family === "A" ? ["93.184.216.34"] : ["::ffff:7f00:1"]));
  await resolveAndValidateHost("example.com", async (_host, family) => family === "A" ? ["93.184.216.34"] : []);
});

Deno.test("enrichment blocks an unsafe redirect before requesting its destination", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(null, { status: 302, headers: { location: "http://127.0.0.1/" } });
  };
  try {
    const response = await handler(new Request("https://example.test/enrich-url", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://93.184.216.34" }),
    }));
    assertEquals(response.status, 422);
    assertEquals(calls, 1);
  } finally { globalThis.fetch = original; }
});
