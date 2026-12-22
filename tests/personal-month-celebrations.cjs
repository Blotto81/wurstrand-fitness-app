// Run with node tests/personal-month-celebrations.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "entries-utils.js"), "utf8");
const store = new Map();
const storage = { getItem: id => store.get(id), setItem: (id, value) => store.set(id, value) };
const ctx = vm.createContext({ storage });
vm.runInContext(code, ctx);
const totals = (entries, player = "Thorsten", month = "2026-12") =>
  ctx.wrcPersonalMonthTotals(entries, player, month);
const zero = { steps: 0, bike: 0, squats: 0, pushups: 0 };
const claim = (before, after, player = "Thorsten", month = "2026-12", usingStorage = storage) =>
  JSON.parse(JSON.stringify(ctx.wrcNewPersonalCelebrations(before, after, player, month, usingStorage)));
const marks = items => items.map(item => item.mark);
assert.deepEqual(marks(claim(zero, { ...zero, steps: 1000 })), []);
assert.deepEqual(marks(claim({ ...zero, steps: 97872 }, { ...zero, steps: 100000 })), [100000]);
assert.deepEqual(marks(claim({ ...zero, steps: 97872 }, { ...zero, steps: 100000 })), []);
assert.deepEqual(marks(claim({ ...zero, steps: 97872 }, { ...zero, steps: 100000 }, "Marian")), [100000]);
assert.deepEqual(marks(claim(zero, { ...zero, steps: 500000 })), [500000]);
assert.deepEqual(marks(claim({ ...zero, steps: 200000 }, { ...zero, steps: 250000 })), []);
assert.deepEqual(marks(claim(zero, { ...zero, steps: 100000 }, "Thorsten", "2027-01")), [100000]);
assert.deepEqual(marks(claim(zero, { ...zero, bike: 99.99999999999999, squats: 250, pushups: 250 })), [100, 250, 250]);
assert.deepEqual(marks(claim(null, zero)), []);
assert.deepEqual(marks(claim({ ...zero, bike: 300 }, { ...zero, bike: 100 })), []);
const inputs = [{ person: "Thorsten", date: "2026-12-22", steps: 97872 }, { person: "Marian", date: "2026-12-22", steps: 99999 }, { person: "Thorsten", date: "2026-11-30", steps: 99999 }];
assert.equal(totals(inputs).steps, 97872);
assert.equal(totals(inputs, "Marian").steps, 99999);
const fresh = vm.createContext({ storage });
vm.runInContext(code, fresh);
assert.equal(fresh.wrcNewPersonalCelebrations(zero, { ...zero, steps: 100000 }, "Thorsten", "2026-12", storage).length, 0);
const blockedStorage = { getItem() { throw Error("blocked"); } };
assert.equal(claim(zero, { ...zero, steps: 100000 }, "Basti", "2026-12", blockedStorage).length, 1);
assert.equal(claim(zero, { ...zero, steps: 100000 }, "Basti", "2026-12", blockedStorage).length, 0);
console.log("Personal monthly celebration tests passed.");
