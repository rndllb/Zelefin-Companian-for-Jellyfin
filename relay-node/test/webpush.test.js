import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import { MAX_BODY, MinuteLimit, apnsPayload, fcmPayload, readBody, validToken } from "../webpush.js";

test("tokens are checked per platform", () => {
  assert.ok(validToken("apns", "ab".repeat(32)));
  assert.ok(!validToken("apns", "../3/device/abc"));
  assert.ok(validToken("fcm", "dXy12:APA91b_abc-def_0123456789"));
  assert.ok(!validToken("fcm", "a/b".repeat(20)));
  assert.ok(!validToken("web", "ab".repeat(32)));
});

test("the body is read as bytes and capped", async () => {
  const bytes = Buffer.from([0, 255, 1, 2]);
  assert.deepEqual(await readBody(Readable.from([bytes])), bytes);
  assert.equal(await readBody(Readable.from([Buffer.alloc(MAX_BODY + 1)])), null);
});

test("a 2048 byte record fits in an Apple and a Firebase message", () => {
  const body = Buffer.alloc(2048, 7);
  assert.ok(Buffer.byteLength(apnsPayload(body)) < 4096);
  assert.ok(Buffer.byteLength(JSON.stringify(fcmPayload("t".repeat(200), body).message.data)) < 4096);
  assert.equal(JSON.parse(apnsPayload(body)).aps["mutable-content"], 1);
});

test("an address is limited per minute", () => {
  const limit = new MinuteLimit(2);
  assert.deepEqual([1, 2, 3].map(() => limit.allow("a", 1000)), [true, true, false]);
  assert.ok(limit.allow("a", 61_000));
});
