/**
 * Builds a standard UPI deep link (`upi://pay?...`) with pre-filled payee and amount.
 *
 * @param {Object} params
 * @param {string} params.upiId - Payee VPA / UPI ID
 * @param {string} params.payeeName - Payee display name
 * @param {number|string} params.amount - Total payable amount in INR
 * @param {string} [params.note] - Transaction note
 * @returns {string} UPI deep link URI
 */
export const buildUpiDeepLink = ({
  upiId,
  payeeName,
  amount,
  note = 'Browtiful Strokes Order',
}) => {
  const numericAmount = Number(amount);
  const formattedAmount = Number.isFinite(numericAmount) ? numericAmount.toFixed(2) : '0.00';

  const params = new URLSearchParams({
    pa: String(upiId || '').trim(),
    pn: String(payeeName || '').trim(),
    am: formattedAmount,
    cu: 'INR',
    tn: String(note || 'Browtiful Strokes Order').trim(),
  });

  return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
};
