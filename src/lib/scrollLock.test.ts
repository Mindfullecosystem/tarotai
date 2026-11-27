import test from "node:test";
import assert from "node:assert/strict";
import { createScrollLockManager } from "./scrollLock.ts";

test("createScrollLockManager keeps lock active across nested modals until all release", () => {
  const states: boolean[] = [];
  const manager = createScrollLockManager({
    setLocked: (locked) => states.push(locked),
  });

  const releaseSanctuary = manager.acquire();
  assert.equal(manager.getActiveCount(), 1);
  assert.deepEqual(states, [true]);

  const releaseOracle = manager.acquire();
  assert.equal(manager.getActiveCount(), 2);
  assert.deepEqual(states, [true]);

  // Closing the inner modal must NOT unlock page scroll while outer overlay remains open
  releaseOracle();
  assert.equal(manager.getActiveCount(), 1);
  assert.deepEqual(states, [true]);

  // Releasing twice must be idempotent
  releaseOracle();
  assert.equal(manager.getActiveCount(), 1);
  assert.deepEqual(states, [true]);

  // Closing the outer overlay unlocks scroll cleanly
  releaseSanctuary();
  assert.equal(manager.getActiveCount(), 0);
  assert.deepEqual(states, [true, false]);
});
