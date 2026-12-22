import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUPPORTER_PRODUCT_ID, getSupporterStatus } from '../src/supporter.js';

const purchase = (purchaseState, productIdentifier = SUPPORTER_PRODUCT_ID) => ({
  productIdentifier,
  purchaseState,
});

test('only a completed purchase gives the badge', () => {
  assert.equal(getSupporterStatus([]), 'none');
  assert.equal(getSupporterStatus([purchase('1')]), 'owned');
  assert.equal(getSupporterStatus([purchase('2')]), 'pending');
  assert.equal(getSupporterStatus([purchase('0')]), 'pending');
});

test('another product does not give the badge', () => {
  assert.equal(getSupporterStatus([purchase('1', 'something_else')]), 'none');
});
