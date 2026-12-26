import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { ago, date, money, short } from "../src/lib/client.ts";

describe("display formatters", () => {
  afterEach(() => mock.timers.reset());

  it("formats Jamaican dollars", () => {
    assert.equal(money(1234567), "J$1,234,567");
    assert.equal(money(-2500.4), "-J$2,500");
    assert.equal(money(0), "J$0");
    assert.equal(money(Number.NaN), "J$0");
  });

  it("shortens large amounts for charts", () => {
    assert.equal(short(950), "J$950");
    assert.equal(short(48_400), "J$48k");
    assert.equal(short(1_250_000), "J$1.25m");
    assert.equal(short(2_000_000), "J$2m");
    assert.equal(short(12_340_000), "J$12.3m");
    assert.equal(short(-5_000), "-J$5k");
  });

  it("describes how long ago something happened", () => {
    const now = Date.UTC(2026, 11, 20, 12);
    mock.timers.enable({ apis: ["Date"], now });
    const iso = (ms) => new Date(now - ms).toISOString();
    assert.equal(ago(iso(20_000)), "just now");
    assert.equal(ago(iso(5 * 60_000)), "5 min ago");
    assert.equal(ago(iso(3 * 3_600_000)), "3 h ago");
    assert.equal(ago(iso(4 * 86_400_000)), "4 d ago");
    assert.match(ago(iso(90 * 86_400_000)), /2026/);
  });

  it("shows plain dates without shifting the day", () => {
    assert.equal(date("2026-03-01"), "Mar 1, 2026");
    assert.equal(date("2026-12-31"), "Dec 31, 2026");
  });
});
