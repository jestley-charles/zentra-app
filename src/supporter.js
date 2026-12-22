// Must match the one-time product ID created in Play Console. Google Play sets the price.
export const SUPPORTER_PRODUCT_ID = 'zentra_supporter';

// Google Play purchase states, as the strings the billing plugin returns.
const PURCHASED = '1';
const PENDING = ['0', '2'];

export const getSupporterStatus = (purchases = []) => {
  const states = purchases
    .filter((p) => p.productIdentifier === SUPPORTER_PRODUCT_ID)
    .map((p) => String(p.purchaseState));
  if (states.includes(PURCHASED)) return 'owned';
  if (states.some((s) => PENDING.includes(s))) return 'pending';
  return 'none';
};

export const getPurchaseErrorMessage = (code) => {
  switch (code) {
    case 'USER_CANCELED':
      return 'Payment cancelled. You were not charged.';
    case 'PURCHASE_PENDING':
      return 'Payment pending. Your badge appears once Google Play confirms it.';
    case 'ITEM_ALREADY_OWNED':
      return 'You already own the Supporter badge.';
    case 'NETWORK_ERROR':
    case 'SERVICE_UNAVAILABLE':
    case 'SERVICE_DISCONNECTED':
    case 'SERVICE_TIMEOUT':
      return 'Could not reach Google Play. Check your connection and try again.';
    default:
      return 'Payment was not confirmed. Check your Google Play order history before trying again.';
  }
};
