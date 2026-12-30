import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { EXPENSE_CATEGORIES, EXPENSE_COLORS, STATUS, ago, can, date, initials, money, short } from '../src/lib/data.ts';

describe('roles', () => {
  it('ranks viewer < member < admin < owner', () => {
    assert.equal(can('owner', 'admin'), true);
    assert.equal(can('admin', 'admin'), true);
    assert.equal(can('member', 'admin'), false);
    assert.equal(can('viewer', 'member'), false);
    assert.equal(can('viewer', 'viewer'), true);
  });

  it('denies when there is no role', () => {
    assert.equal(can(null, 'viewer'), false);
    assert.equal(can(undefined, 'viewer'), false);
  });
});

describe('labels', () => {
  it('has a label and tone for every invoice status and role', () => {
    for (const key of ['draft', 'sent', 'overdue', 'paid', 'invited', 'owner', 'admin', 'member', 'viewer']) {
      assert.ok(STATUS[key]?.label, `missing ${key}`);
    }
    assert.equal(STATUS.overdue.tone, 'amber', 'overdue needs attention; red is only for errors');
  });

  it('gives each expense category a colour', () => {
    assert.deepEqual(EXPENSE_CATEGORIES, Object.keys(EXPENSE_COLORS));
    assert.ok(EXPENSE_CATEGORIES.includes('Other'));
    for (const c of Object.values(EXPENSE_COLORS)) assert.match(c, /^#[0-9A-F]{6}$/i);
  });
});

describe('formatters', () => {
  afterEach(() => mock.timers.reset());

  it('formats money in Jamaican dollars', () => {
    assert.equal(money(1500000), 'J$1,500,000');
    assert.equal(money(-1234.4), '-J$1,234');
    assert.equal(money('abc'), 'J$0');
  });

  it('shortens amounts', () => {
    assert.equal(short(640), 'J$640');
    assert.equal(short(12_600), 'J$13k');
    assert.equal(short(1_500_000), 'J$1.5m');
    assert.equal(short(-3_000_000), '-J$3m');
  });

  it('makes initials from up to two names', () => {
    assert.equal(initials('Alicia Brown'), 'AB');
    assert.equal(initials('  grace   clarke  hall '), 'GC');
    assert.equal(initials('Kemar'), 'K');
    assert.equal(initials(''), '');
  });

  it('shows dates and relative times', () => {
    assert.equal(date('2026-07-04'), 'Jul 4');
    const now = Date.UTC(2026, 11, 20, 12);
    mock.timers.enable({ apis: ['Date'], now });
    const iso = (ms) => new Date(now - ms).toISOString();
    assert.equal(ago(iso(30_000)), 'just now');
    assert.equal(ago(iso(-60_000)), 'just now');
    assert.equal(ago(iso(119 * 60_000)), '1 h ago');
    assert.equal(ago(iso(59 * 60_000)), '59 min ago');
    assert.equal(ago(iso(3 * 86_400_000)), '3 d ago');
    assert.equal(ago('2026-01-15'), 'Jan 15');
  });
});
