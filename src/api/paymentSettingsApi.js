import client from './client';
import { DEMO_MODE, UPI_CONFIG } from '../config/constants';

const DEMO_SETTINGS_KEY = 'browtiful_strokes_payment_settings';

export const getPaymentSettings = async () => {
  if (DEMO_MODE) {
    try {
      const stored = localStorage.getItem(DEMO_SETTINGS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // Fallback to default config
    }
    return {
      ...UPI_CONFIG,
      fallbackQrUrl: null,
    };
  }

  const response = await client.get('/payment-settings');
  return response.data.data;
};
