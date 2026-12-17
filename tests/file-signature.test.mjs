import test from "node:test";
import assert from "node:assert/strict";
import { matchesDeclaredType } from "../src/domain/file-signature.ts";

const bytes = (...values) => Uint8Array.from([...values, ...new Array(Math.max(0, 16 - values.length)).fill(0)]);
const text = (value) => new TextEncoder().encode(value.padEnd(16, " "));

test("real file headers match their declared type", () => {
  assert.ok(matchesDeclaredType(bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg"));
  assert.ok(matchesDeclaredType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), "image/png"));
  assert.ok(matchesDeclaredType(text("GIF89a"), "image/gif"));
  assert.ok(matchesDeclaredType(text("RIFF....WEBP"), "image/webp"));
  assert.ok(matchesDeclaredType(text("%PDF-1.7 and more"), "application/pdf"));
  assert.ok(matchesDeclaredType(text("\0\0\0\x18ftypmp42"), "video/mp4"));
  assert.ok(matchesDeclaredType(bytes(0x1a, 0x45, 0xdf, 0xa3), "video/webm"));
  assert.ok(matchesDeclaredType(text("OggS"), "audio/ogg"));
  assert.ok(matchesDeclaredType(text("RIFF....WAVEfmt "), "audio/wav"));
  assert.ok(matchesDeclaredType(text("ID3"), "audio/mpeg"));
  assert.ok(matchesDeclaredType(text("Plain notes, £ and é."), "text/plain"));
});

test("a file that is not what it claims is refused", () => {
  assert.equal(matchesDeclaredType(text("<script>alert(1)</script>"), "image/png"), false);
  assert.equal(matchesDeclaredType(bytes(0x4d, 0x5a, 0x90), "application/pdf"), false);
  assert.equal(matchesDeclaredType(bytes(0xff, 0xd8, 0xff), "video/mp4"), false);
  assert.equal(matchesDeclaredType(bytes(0, 1, 2, 3), "text/plain"), false);
  assert.equal(matchesDeclaredType(text("anything"), "application/x-msdownload"), false);
  assert.equal(matchesDeclaredType(new Uint8Array(0), "image/png"), false);
});
