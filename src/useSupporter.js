import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { SUPPORTER_PRODUCT_ID, getPurchaseErrorMessage, getSupporterStatus } from './supporter';

// Kept outside the ZENTRA data so a backup file never carries the badge to another person.
const CACHE_KEY = 'zentra_supporter_owned';

const readCache = () => {
  try {
    return localStorage.getItem(CACHE_KEY) === '1';
  } catch {
    return false;
  }
};

const writeCache = (owned) => {
  try {
    if (owned) localStorage.setItem(CACHE_KEY, '1');
    else localStorage.removeItem(CACHE_KEY);
  } catch {
    // Google Play stays the source of truth, so a failed cache write is harmless
  }
};

export function useSupporter() {
  // 'loading' | 'none' | 'pending' | 'owned' | 'offline'
  const [status, setStatus] = useState(() => (readCache() ? 'owned' : 'loading'));
  const [price, setPrice] = useState(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) {
      setStatus('none');
      return 'none';
    }

    let next;
    try {
      const { purchases } = await NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.INAPP,
      });
      next = getSupporterStatus(purchases);
      writeCache(next === 'owned');
    } catch {
      next = readCache() ? 'owned' : 'offline';
    }
    setStatus(next);

    if (next !== 'owned') {
      try {
        const { products } = await NativePurchases.getProducts({
          productIdentifiers: [SUPPORTER_PRODUCT_ID],
          productType: PURCHASE_TYPE.INAPP,
        });
        setPrice(products.find((p) => p.identifier === SUPPORTER_PRODUCT_ID)?.priceString || null);
      } catch {
        setPrice(null);
      }
    }
    return next;
  }, []);

  useEffect(() => {
    let listener;
    let removed = false;

    // Also reports payments that finish later, such as cash paid at 7-Eleven
    const connect = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          const handle = await NativePurchases.addListener('transactionUpdated', refresh);
          if (removed) handle.remove();
          else listener = handle;
        } catch {
          // Without the listener, the badge still updates the next time the app opens
        }
      }
      if (!removed) await refresh();
    };
    connect();

    return () => {
      removed = true;
      listener?.remove();
    };
  }, [refresh]);

  const buy = useCallback(async () => {
    setBusy(true);
    let error = null;
    try {
      await NativePurchases.purchaseProduct({
        productIdentifier: SUPPORTER_PRODUCT_ID,
        productType: PURCHASE_TYPE.INAPP,
      });
    } catch (err) {
      error = err;
    }
    const next = await refresh();
    setBusy(false);
    if (next === 'owned') return 'Thank you! You are now a ZENTRA Supporter.';
    return getPurchaseErrorMessage(next === 'pending' ? 'PURCHASE_PENDING' : error?.code);
  }, [refresh]);

  return { status, price, busy, buy, refresh };
}
