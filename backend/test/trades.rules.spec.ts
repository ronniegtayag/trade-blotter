import { describe, expect, it } from 'vitest';
import { assertCanAmendTrade, assertCanCancelTrade } from '../src/modules/trades/trades.rules';

describe('assertCanAmendTrade', () => {
  it('allows ACTIVE trades', () => {
    expect(() => assertCanAmendTrade('ACTIVE')).not.toThrow();
  });

  it('rejects CANCELLED trades', () => {
    expect(() => assertCanAmendTrade('CANCELLED')).toThrow('TRADE_CANCELLED_IMMUTABLE');
  });
});

describe('assertCanCancelTrade', () => {
  it('allows ACTIVE trades', () => {
    expect(() => assertCanCancelTrade('ACTIVE')).not.toThrow();
  });

  it('rejects already CANCELLED trades', () => {
    expect(() => assertCanCancelTrade('CANCELLED')).toThrow('TRADE_ALREADY_CANCELLED');
  });
});