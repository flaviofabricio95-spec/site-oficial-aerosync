import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canEdit, isPublished } from "./rules";
describe("Blog access rules", () => {
  it("authors can edit only their drafts and requested adjustments", () => {
    assert.equal(canEdit("author", true, true, "draft"), true);
    assert.equal(canEdit("author", true, true, "needs_changes"), true);
    for (const status of ["pending", "review", "approved", "scheduled", "published", "archived"])
      assert.equal(canEdit("author", true, true, status), false);
    assert.equal(canEdit("author", true, false, "draft"), false);
  });
  it("disabled members cannot edit even as administrators", () => {
    assert.equal(canEdit("admin", false, true, "draft"), false);
    assert.equal(canEdit("admin", true, false, "published"), true);
  });
  it("visitors see only published articles or schedules whose date has arrived", () => {
    const now = Date.parse("2026-11-27T18:00:00Z");
    assert.equal(isPublished("scheduled", "2026-11-27T18:01:00Z", now), false);
    assert.equal(isPublished("scheduled", "2026-11-27T18:00:00Z", now), true);
    assert.equal(isPublished("published", "2026-11-26T18:00:00Z", now), true);
    assert.equal(isPublished("draft", "2026-11-26T18:00:00Z", now), false);
    assert.equal(isPublished("published", null, now), false);
  });
});
