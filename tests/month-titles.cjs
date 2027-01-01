const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const fixture = html.match(/function getMonthTitle\(key\) \{[\s\S]*?\n    \}(?=\s+function getLastEntryDate)/);
assert.ok(fixture, "month title helper exists");
const ctx = vm.createContext({});
vm.runInContext(fixture[0], ctx);
const title = ctx.getMonthTitle;
assert.equal(title("2027-01"), "Just do it Januar");
assert.equal(title("2028-01"), "Just do it Januar II");
assert.equal(title("2029-01"), "Just do it Januar III");
assert.equal(title("2030-01"), "Just do it Januar IV");
assert.equal(title("2036-01"), "Just do it Januar X");
assert.equal(title("2056-01"), "Just do it Januar XXX");
assert.equal(title("2026-01"), "Wurstrand");
assert.equal(title("invalid"), "Wurstrand");
const otherTitles = ["Fitter Februar","Mächtiger März","Aktiver April","Mutiger Mai","Jubelnder Juni","Jäger Juli","Ausdauer-August","Starker September","Offensiver Oktober","Niemals-müde November","Dezember der Disziplin"];
for (let month=2; month<=12; month++) {
  const mm = String(month).padStart(2,"0");
  assert.equal(title("2026-"+mm),otherTitles[month-2]);
  assert.equal(title("2027-"+mm),otherTitles[month-2]+" II");
  assert.equal(title("2028-"+mm),otherTitles[month-2]+" III");
}
console.log("PASS January title and permanent edition sequence, leap years, all remaining monthly titles unchanged.");
