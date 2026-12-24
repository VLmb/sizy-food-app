const test = require("node:test");
const assert = require("node:assert/strict");
const { setDayExcluded, importDays, uploadDays, mergeDays } = require("./daySync");

const day = "2026-03-01";
const other = "2026-03-02";
const remote = { excludedDays: { [day]: true } };

test("a fresh device downloads exclusions without re-uploading its snapshot", () => {
  const local = mergeDays({}, {}, remote);
  assert.deepEqual(local.excludedDays, remote.excludedDays);
  assert.deepEqual(uploadDays(local), {});
  const changed = setDayExcluded(local, other, true);
  assert.deepEqual(uploadDays(changed), { excludedDayChanges: { [other]: true } });
  const result = mergeDays(changed, changed, { excludedDays: { [other]: true } });
  assert.deepEqual(result.excludedDays, { [other]: true });
  assert.deepEqual(uploadDays(result), {});
});

test("restoring a day during sync survives the response and an offline restart", () => {
  const pending = setDayExcluded({}, day, true);
  const current = setDayExcluded(pending, day, false);
  assert.deepEqual(mergeDays(pending, current, remote), {});
  assert.deepEqual(uploadDays(JSON.parse(JSON.stringify(current))), {
    excludedDayChanges: { [day]: false },
  });
  assert.throws(() => mergeDays(current, current, {}), /Обновите сервер/);
  assert.deepEqual(mergeDays({}, {}, {}), {});
});

test("legacy and guest exclusions seed dates without replacing explicit restores", () => {
  assert.deepEqual(uploadDays(remote), { excludedDaySeeds: remote.excludedDays });
  const local = setDayExcluded(remote, day, false);
  const guest = { excludedDays: { [day]: true, [other]: true } };
  const imported = { ...local, ...importDays(local, guest) };
  assert.deepEqual(imported.excludedDays, { [other]: true });
  assert.deepEqual(uploadDays(imported), {
    excludedDaySeeds: guest.excludedDays,
    excludedDayChanges: { [day]: false },
  });
});
