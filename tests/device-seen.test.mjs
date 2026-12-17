import test from "node:test";
import assert from "node:assert/strict";
import { shouldTouchDevice, DEVICE_TOUCH_MS } from "../src/domain/device-seen.ts";

const now = 1_800_000_000_000;
test("a new device is always recorded", () => assert.equal(shouldTouchDevice(undefined, now, false), true));
test("background polling never writes", () => assert.equal(shouldTouchDevice({ seen_at: now - 10 * 60_000 }, now, true), false));
test("a foreground request inside 30 seconds does not write", () => assert.equal(shouldTouchDevice({ seen_at: now - DEVICE_TOUCH_MS + 1 }, now, false), false));
test("a foreground request after 30 seconds refreshes last seen", () => assert.equal(shouldTouchDevice({ seen_at: now - DEVICE_TOUCH_MS }, now, false), true));
test("the refresh interval stays well under the shortest idle timeout", () => assert.ok(DEVICE_TOUCH_MS * 10 <= 5 * 60_000));
