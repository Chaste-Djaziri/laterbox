import { assertEquals, assertThrows } from "jsr:@std/assert";
import { corsHeaders, handler, isAllowedOrigin, objectKeyFor, validateAttachment } from "./index.ts";

const VALID_ATTACHMENT_ID = "11111111-1111-4111-8111-111111111111";
const VALID_ITEM_ID = "22222222-2222-4222-8222-222222222222";
const VALID_USER_ID = "33333333-3333-4333-8333-333333333333";
const VALID_SHA = "a".repeat(64);

Deno.test("validateAttachment and objectKeyFor reject path traversal extensions", () => {
  for (const badExt of ["../evil", "pdf/../../other", "svg+xml", "tar.gz", "", "a".repeat(17)]) {
    assertThrows(() =>
      validateAttachment({
        attachmentId: VALID_ATTACHMENT_ID,
        itemId: VALID_ITEM_ID,
        originalFileName: "file.txt",
        extension: badExt,
        mimeType: "text/plain",
        byteSize: 128,
        sha256: VALID_SHA,
      }),
    );
    assertThrows(() => objectKeyFor(VALID_USER_ID, VALID_ATTACHMENT_ID, badExt));
  }

  const valid = validateAttachment({
    attachmentId: VALID_ATTACHMENT_ID,
    itemId: VALID_ITEM_ID,
    originalFileName: "report.pdf",
    extension: "PDF",
    mimeType: "application/pdf",
    byteSize: 1024,
    sha256: VALID_SHA,
  });
  assertEquals(valid.extension, "pdf");
  assertEquals(
    objectKeyFor(VALID_USER_ID, VALID_ATTACHMENT_ID, valid.extension),
    `users/${VALID_USER_ID}/attachments/${VALID_ATTACHMENT_ID}/original.pdf`,
  );
});

Deno.test("CORS rejects untrusted origins and omits wildcard", async () => {
  assertEquals(isAllowedOrigin("https://evil.example"), false);
  assertEquals(isAllowedOrigin("https://app.laterbox.dev"), true);

  const untrustedReq = new Request("https://example.test/attachment-storage", {
    method: "OPTIONS",
    headers: { origin: "https://evil.example" },
  });
  const untrustedHeaders = new Headers(corsHeaders(untrustedReq));
  assertEquals(untrustedHeaders.get("access-control-allow-origin"), null);

  const preflight = await handler(untrustedReq);
  assertEquals(preflight.status, 403);

  const trustedReq = new Request("https://example.test/attachment-storage", {
    method: "OPTIONS",
    headers: { origin: "https://app.laterbox.dev" },
  });
  const trustedPreflight = await handler(trustedReq);
  assertEquals(trustedPreflight.status, 204);
  assertEquals(trustedPreflight.headers.get("access-control-allow-origin"), "https://app.laterbox.dev");
});

Deno.test("oversized attachment-storage requests are rejected with 413", async () => {
  const response = await handler(
    new Request("https://example.test/attachment-storage", {
      method: "POST",
      headers: { authorization: "Bearer some-token" },
      body: JSON.stringify({ action: "prepare-download", padding: "x".repeat(20_000) }),
    }),
  );
  assertEquals(response.status, 413);
  assertEquals(response.headers.get("cache-control"), "no-store");
});
