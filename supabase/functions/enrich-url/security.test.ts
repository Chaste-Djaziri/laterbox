import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import { classifyByDomain, handler, parseAndValidateUrl, resetEnrichRateLimitForTests, resolveAndValidateHost } from "./index.ts";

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
  resetEnrichRateLimitForTests();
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

Deno.test("domain rules enforce exact boundaries and strip private metadata URLs", async () => {
  assertEquals(classifyByDomain("evilyoutube.com", "/watch"), null);
  assertEquals(classifyByDomain("bad-ticketmaster.com", "/event"), null);
  assertEquals(classifyByDomain("s3.amazonaws.com", "/bucket"), null);

  resetEnrichRateLimitForTests();
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    '<html><head><title>Safe</title><meta property="og:image" content="http://169.254.169.254/latest/meta-data"><link rel="icon" href="http://127.0.0.1/fav.ico"></head></html>',
    { status: 200, headers: { "content-type": "text/html" } },
  );
  try {
    const response = await handler(new Request("https://example.test/enrich-url", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://93.184.216.34" }),
    }));
    assertEquals(response.status, 200);
    const data = await response.json();
    assertEquals(data.previewImageUrl, null);
    assertEquals(data.faviconUrl, "https://www.google.com/s2/favicons?domain=93.184.216.34&sz=128");
  } finally { globalThis.fetch = original; }
});

Deno.test("edge enrichment enforces per-IP rate limits", async () => {
  resetEnrichRateLimitForTests();
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("<html><title>Ok</title></html>", {
    status: 200,
    headers: { "content-type": "text/html" },
  });
  try {
    for (let i = 0; i < 15; i++) {
      const ok = await handler(new Request("https://example.test/enrich-url", {
        method: "POST",
        headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.10" },
        body: JSON.stringify({ url: "https://93.184.216.34" }),
      }));
      assertEquals(ok.status, 200);
    }
    const denied = await handler(new Request("https://example.test/enrich-url", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.10" },
      body: JSON.stringify({ url: "https://93.184.216.34" }),
    }));
    assertEquals(denied.status, 429);
    assertEquals(denied.headers.get("retry-after"), "60");
  } finally {
    resetEnrichRateLimitForTests();
    globalThis.fetch = original;
  }
});

Deno.test("enrichment rejects oversized request bodies before upstream fetch", async () => {
  resetEnrichRateLimitForTests();
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("Unexpected upstream fetch"); };
  try {
    const response = await handler(new Request("https://example.test/enrich-url", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://example.com", padding: "x".repeat(8192) }),
    }));
    assertEquals(response.status, 413);
    assertEquals(calls, 0);
  } finally {
    resetEnrichRateLimitForTests();
    globalThis.fetch = original;
  }
});
