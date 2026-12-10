import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { checkoutSchema } from '../validation/checkoutSchema';
import { createOrder } from '../api/orderApi';
import { getPaymentSettings } from '../api/paymentSettingsApi';
import { useNavigate, Link } from 'react-router-dom';
import {
  ShoppingBag,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Truck,
  Smartphone,
  Copy,
  Check,
  Upload,
  X,
  ShieldCheck,
  QrCode,
} from 'lucide-react';
import { UPI_CONFIG, MEDIA_URL } from '../config/constants';
import { LOCAL_IMAGES } from '../config/images';
import { resolveProductImageUrl } from '../utils/productUtils';

import { calculateShipping } from '../utils/shippingUtils';
import { buildUpiDeepLink } from '../utils/upiUtils';

const MAX_SCREENSHOT_SIZE = 5 * 1024 * 1024;
const ALLOWED_SCREENSHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];

const Checkout = () => {
  const { cart, getSubtotal, clearCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState(null);
  const [copiedField, setCopiedField] = useState(null);
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState(null);
  const [screenshotError, setScreenshotError] = useState(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [utrError, setUtrError] = useState(null);
  const [paymentSettings, setPaymentSettings] = useState({
    ...UPI_CONFIG,
    fallbackQrUrl: null,
  });
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant',
    });

    let isMounted = true;
    getPaymentSettings()
      .then((settings) => {
        if (isMounted && settings?.upiId) {
          setPaymentSettings({
            upiId: settings.upiId,
            payeeName: settings.payeeName || UPI_CONFIG.payeeName,
            displayName: settings.displayName || UPI_CONFIG.displayName,
            upiPhone: settings.upiPhone ?? UPI_CONFIG.upiPhone,
            fallbackQrUrl: settings.fallbackQrUrl || null,
          });
        }
      })
      .catch(() => {
        // Silently retain UPI_CONFIG fallback if settings endpoint is unavailable
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      country: 'India',
    },
  });

  const watchCity = watch('city', '');
  const watchState = watch('state', '');

  // Weight Calculation Rules
  const totalWeightInGrams = cart.reduce((total, item) => {
    return total + (item.weight || 0) * item.qty;
  }, 0);

  const { shippingCharge, chargeableWeightKg, shippingRatePerKg, shippingZone } = calculateShipping(
    totalWeightInGrams,
    watchState,
    watchCity
  );

  const hasInvalidWeight = cart.some(item => !item.weight || item.weight <= 0);
  let shippingError = null;

  const subtotal = getSubtotal();
  const grandTotal = subtotal + shippingCharge;

  const upiUrl = buildUpiDeepLink({
    upiId: paymentSettings.upiId,
    payeeName: paymentSettings.payeeName,
    amount: grandTotal,
    note: `${paymentSettings.displayName || UPI_CONFIG.displayName} Order`,
  });

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUrl, { width: 220, margin: 2 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUrl]);

  const resolvedFallbackQrUrl = paymentSettings.fallbackQrUrl
    ? paymentSettings.fallbackQrUrl.startsWith('http') ||
      paymentSettings.fallbackQrUrl.startsWith('data:') ||
      paymentSettings.fallbackQrUrl.startsWith('blob:')
      ? paymentSettings.fallbackQrUrl
      : `${MEDIA_URL}${paymentSettings.fallbackQrUrl.startsWith('/') ? '' : '/'}${paymentSettings.fallbackQrUrl}`
    : null;

  useEffect(() => {
    return () => {
      if (screenshotPreview) {
        URL.revokeObjectURL(screenshotPreview);
      }
    };
  }, [screenshotPreview]);

  const handleCopy = async (text, fieldKey, label) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(text));
      }
      setCopiedField(fieldKey);
      showToast(`${label} copied!`, 'success');
      setTimeout(() => {
        setCopiedField((prev) => (prev === fieldKey ? null : prev));
      }, 2000);
    } catch {
      showToast(`Unable to copy ${label}. Please copy manually.`, 'error');
    }
  };

  const handleScreenshotChange = (e) => {
    const file = e.target.files?.[0];
    setScreenshotError(null);
    if (!file) return;

    if (!ALLOWED_SCREENSHOT_TYPES.includes(file.type)) {
      setScreenshotError('Please upload a valid JPEG, PNG, or WEBP image.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_SCREENSHOT_SIZE) {
      setScreenshotError('Screenshot file size must be 5MB or less.');
      e.target.value = '';
      return;
    }

    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }

    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
  };

  const handleRemoveScreenshot = () => {
    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }
    setScreenshotFile(null);
    setScreenshotPreview(null);
    setScreenshotError(null);
  };

  const handleUtrChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 12);
    setUtrNumber(digitsOnly);
    if (utrError && /^\d{12}$/.test(digitsOnly)) {
      setUtrError(null);
    }
  };

  const onSubmitOrder = async (formData) => {
    let hasPaymentProofError = false;

    if (!screenshotFile) {
      setScreenshotError('Payment screenshot is required.');
      hasPaymentProofError = true;
    }

    const cleanedUtr = utrNumber.trim();
    if (!/^\d{12}$/.test(cleanedUtr)) {
      setUtrError('Please enter a valid 12-digit UTR / UPI Reference number.');
      hasPaymentProofError = true;
    }

    if (hasPaymentProofError) {
      showToast('Please upload your UPI payment screenshot and enter a valid 12-digit UTR number.', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      setOrderError(null);

      const itemsPayload = cart.map((item) => ({
        productId: item.productId,
        qty: item.qty,
      }));

      const orderPayload = {
        customerName: formData.customerName,
        phone: formData.phone,
        address: {
          street: formData.street,
          city: formData.city,
          state: formData.state,
          zip: formData.zip,
          country: formData.country,
        },
        items: itemsPayload,
        subtotal: subtotal,
        shippingCharge: shippingCharge,
        totalAmount: grandTotal,
        utrNumber: cleanedUtr,
        paymentScreenshot: screenshotFile,
      };

      const orderResult = await createOrder(orderPayload);
      const order = orderResult?.order || orderResult;

      clearCart();
      navigate('/order-success', {
        state: {
          orderId: order._id,
          subtotal: order.subtotal,
          shippingCharge: order.shippingCharge,
          totalAmount: order.totalAmount,
          customerName: order.customerName,
          phone: order.phone,
          utrNumber: order.utrNumber || cleanedUtr,
          paymentStatus: order.paymentStatus || 'Pending Verification',
        },
      });
    } catch (err) {
      console.error('Checkout Order Error:', err);

      const serverMsg = err.response?.data?.message;
      let friendlyErr = serverMsg || err.message || 'Failed to place order. Please try again later.';
      if (!err.response && !err.message) {
        friendlyErr = 'Network connection failed. Please check your internet and try again.';
      }

      setOrderError(friendlyErr);
      showToast(friendlyErr, 'error');
      setIsSubmitting(false);
    }
  };

  if (!cart || cart.length === 0) {
    return (
      <div className="min-h-screen bg-cream py-16 px-4 flex flex-col items-center justify-center text-center">
        <div className="bg-white rounded-lg border border-beige/60 p-8 max-w-md w-full shadow-sm">
          <ShoppingBag className="w-16 h-16 text-beige mx-auto mb-4" />
          <h2 className="font-serif text-2xl font-bold text-forest mb-2">Checkout is empty</h2>
          <p className="text-charcoal/70 text-sm mb-6">
            You don't have any items in your shopping cart yet. Explore our mehendi products and add them to your cart before checking out.
          </p>
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-forest hover:bg-forest-light text-cream font-semibold rounded-md transition-all duration-300 text-sm shadow"
          >
            Go to Shop
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream py-10 px-4 md:px-8">
      <div className="max-w-6xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-forest hover:text-forest-light mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Shop
        </Link>

        <h1 className="text-3xl md:text-4xl font-serif font-bold text-forest text-left mb-8">
          Checkout details
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Billing Form */}
          <form
            onSubmit={handleSubmit(onSubmitOrder)}
            className="lg:col-span-7 bg-white p-6 md:p-8 rounded-lg border border-beige/60 space-y-6 text-left"
          >
            <h2 className="font-serif text-xl font-bold text-forest border-b border-beige/45 pb-3 mb-4">
              Shipping & Contact Information
            </h2>

            {orderError && (
              <div className="bg-errorred text-errorred-text border border-errorred-text/20 p-4 rounded-md text-sm flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Order Error:</span> {orderError}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="checkout-name" className="block text-xs font-semibold text-charcoal/60 uppercase tracking-wide mb-1">
                  Full Name
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  placeholder="E.g., Nasheeha Tabassum"
                  {...register('customerName')}
                  className={`w-full px-4 py-2.5 text-sm rounded-md border bg-white text-charcoal transition-all duration-200 ${
                    errors.customerName ? 'border-errorred-text/50 focus:ring-1 focus:ring-errorred-text focus:border-errorred-text' : 'border-beige focus:border-forest focus:ring-1 focus:ring-forest'
                  }`}
                />
                {errors.customerName && (
                  <p className="text-errorred-text text-[11px] mt-1 font-medium">{errors.customerName.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-phone" className="block text-xs font-semibold text-charcoal/60 uppercase tracking-wide mb-1">
                  Phone Number
                </label>
                <input
                  id="checkout-phone"
                  type="text"
                  placeholder="10-digit mobile number"
                  {...register('phone')}
                  className={`w-full px-4 py-2.5 text-sm rounded-md border bg-white text-charcoal transition-all duration-200 ${
                    errors.phone ? 'border-errorred-text/50 focus:ring-1 focus:ring-errorred-text focus:border-errorred-text' : 'border-beige focus:border-forest focus:ring-1 focus:ring-forest'
                  }`}
                />
                {errors.phone && (
                  <p className="text-errorred-text text-[11px] mt-1 font-medium">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="checkout-street" className="block text-xs font-semibold text-charcoal/60 uppercase tracking-wide mb-1">
                Street Address
              </label>
              <input
                id="checkout-street"
                type="text"
                placeholder="House, apartment, suite, street name"
                {...register('street')}
                className={`w-full px-4 py-2.5 text-sm rounded-md border bg-white text-charcoal transition-all duration-200 ${
                  errors.street ? 'border-errorred-text/50 focus:ring-1 focus:ring-errorred-text focus:border-errorred-text' : 'border-beige focus:border-forest focus:ring-1 focus:ring-forest'
                }`}
              />
              {errors.street && (
                <p className="text-errorred-text text-[11px] mt-1 font-medium">{errors.street.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="col-span-1 md:col-span-1">
                <label htmlFor="checkout-city" className="block text-xs font-semibold text-charcoal/60 uppercase tracking-wide mb-1">
                  City
                </label>
                <input
                  id="checkout-city"
                  type="text"
                  placeholder="City"
                  {...register('city')}
                  className={`w-full px-4 py-2.5 text-sm rounded-md border bg-white text-charcoal transition-all duration-200 ${
                    errors.city ? 'border-errorred-text/50 focus:ring-1 focus:ring-errorred-text focus:border-errorred-text' : 'border-beige focus:border-forest focus:ring-1 focus:ring-forest'
                  }`}
                />
                {errors.city && (
                  <p className="text-errorred-text text-[11px] mt-1 font-medium">{errors.city.message}</p>
                )}
              </div>

              <div className="col-span-1 md:col-span-1">
                <label htmlFor="checkout-state" className="block text-xs font-semibold text-charcoal/60 uppercase tracking-wide mb-1">
                  State
                </label>
                <input
                  id="checkout-state"
                  type="text"
                  placeholder="State"
                  {...register('state')}
                  className={`w-full px-4 py-2.5 text-sm rounded-md border bg-white text-charcoal transition-all duration-200 ${
                    errors.state ? 'border-errorred-text/50 focus:ring-1 focus:ring-errorred-text focus:border-errorred-text' : 'border-beige focus:border-forest focus:ring-1 focus:ring-forest'
                  }`}
                />
                {errors.state && (
                  <p className="text-errorred-text text-[11px] mt-1 font-medium">{errors.state.message}</p>
                )}
              </div>

              <div className="col-span-1 md:col-span-1">
                <label htmlFor="checkout-zip" className="block text-xs font-semibold text-charcoal/60 uppercase tracking-wide mb-1">
                  PIN Code
                </label>
                <input
                  id="checkout-zip"
                  type="text"
                  placeholder="6-digit ZIP"
                  {...register('zip')}
                  className={`w-full px-4 py-2.5 text-sm rounded-md border bg-white text-charcoal transition-all duration-200 ${
                    errors.zip ? 'border-errorred-text/50 focus:ring-1 focus:ring-errorred-text focus:border-errorred-text' : 'border-beige focus:border-forest focus:ring-1 focus:ring-forest'
                  }`}
                />
                {errors.zip && (
                  <p className="text-errorred-text text-[11px] mt-1 font-medium">{errors.zip.message}</p>
                )}
              </div>

              <div className="col-span-1 md:col-span-1">
                <label htmlFor="checkout-country" className="block text-xs font-semibold text-charcoal/60 uppercase tracking-wide mb-1">
                  Country
                </label>
                <input
                  id="checkout-country"
                  type="text"
                  disabled
                  {...register('country')}
                  className="w-full px-4 py-2.5 text-sm rounded-md border border-beige bg-beige/25 text-charcoal/60 cursor-not-allowed font-semibold"
                />
              </div>
            </div>

              <div className="pt-6 border-t border-beige/40 space-y-5">
                <div className="flex items-center justify-between border-b border-beige/40 pb-3">
                  <h2 className="font-serif text-xl font-bold text-forest flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-forest" />
                    <span>UPI Payment &amp; Proof Verification</span>
                  </h2>
                  <span className="text-xs font-bold text-forest bg-beige/40 px-2.5 py-1 rounded-full">
                    Total: ₹{grandTotal}
                  </span>
                </div>

                {/* 1. Primary Mobile UPI Deep Link Button */}
                <a
                  href={upiUrl}
                  className="w-full py-3.5 px-4 bg-[#1a7f37] hover:bg-[#15692d] text-white font-bold rounded-md transition-all duration-300 shadow flex items-center justify-center gap-2 text-sm"
                >
                  <Smartphone className="w-5 h-5" />
                  <span>Pay ₹{grandTotal} via UPI App</span>
                </a>

                {/* 2. Desktop & Fallback QR Code + UPI Details Card */}
                <div className="bg-[#faf8f5] border border-beige/60 rounded-lg p-4 space-y-4 text-xs">
                  <p className="font-semibold text-charcoal/80">
                    Paying on desktop or via another device? Scan the QR code or transfer the exact amount using the UPI details below:
                  </p>

                  {(qrDataUrl || resolvedFallbackQrUrl) && (
                    <div className="flex flex-wrap items-center justify-center gap-4 bg-white border border-beige/60 rounded-lg p-4">
                      {qrDataUrl && (
                        <div className="flex flex-col items-center gap-1.5">
                          <img
                            src={qrDataUrl}
                            alt={`UPI QR code for ₹${grandTotal}`}
                            className="w-40 h-40 object-contain rounded border border-beige/40 p-1 bg-white"
                          />
                          <span className="text-[11px] font-semibold text-forest flex items-center gap-1">
                            <QrCode className="w-3.5 h-3.5" />
                            Dynamic QR (₹{grandTotal})
                          </span>
                        </div>
                      )}
                      {resolvedFallbackQrUrl && (
                        <div className="flex flex-col items-center gap-1.5">
                          <img
                            src={resolvedFallbackQrUrl}
                            alt="Merchant Fallback UPI QR Code"
                            className="w-40 h-40 object-contain rounded border border-beige/40 p-1 bg-white"
                          />
                          <span className="text-[11px] font-semibold text-charcoal/70">
                            Fallback Studio QR
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white border border-beige/60 rounded-md p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-charcoal/50">UPI ID</p>
                        <p className="font-mono font-bold text-forest truncate">{paymentSettings.upiId}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentSettings.upiId, 'upiId', 'UPI ID')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-beige/30 hover:bg-beige/60 text-forest font-semibold rounded text-[11px] shrink-0 cursor-pointer transition-colors"
                      >
                        {copiedField === 'upiId' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedField === 'upiId' ? 'Copied' : 'Copy UPI ID'}</span>
                      </button>
                    </div>

                    <div className="bg-white border border-beige/60 rounded-md p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-charcoal/50">Exact Amount</p>
                        <p className="font-bold text-forest text-sm">₹{grandTotal}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(grandTotal, 'amount', 'Amount')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-beige/30 hover:bg-beige/60 text-forest font-semibold rounded text-[11px] shrink-0 cursor-pointer transition-colors"
                      >
                        {copiedField === 'amount' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedField === 'amount' ? 'Copied' : 'Copy Amount'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-charcoal/70 pt-1">
                    <span>
                      Payee Name: <strong className="text-charcoal">{paymentSettings.payeeName}</strong>
                    </span>
                    {paymentSettings.upiPhone && (
                      <span>
                        UPI Phone: <strong className="text-charcoal font-mono">{paymentSettings.upiPhone}</strong>
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2 font-medium">
                    If your UPI app asks to enter or confirm the amount (or hits the ₹2,000 gallery scan limit), please enter ₹{grandTotal} exactly.
                  </p>
                </div>

                {/* 3. Required Payment Proof Inputs */}
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="payment-screenshot"
                      className="block text-xs font-semibold text-charcoal/70 uppercase tracking-wide mb-1.5"
                    >
                      Payment Screenshot (JPEG, PNG, WEBP, Max 5MB) *
                    </label>

                    {!screenshotPreview ? (
                      <label
                        htmlFor="payment-screenshot"
                        className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg p-5 cursor-pointer transition-colors ${
                          screenshotError
                            ? 'border-errorred-text/50 bg-errorred/10'
                            : 'border-beige hover:border-forest bg-cream/30'
                        }`}
                      >
                        <Upload className="w-6 h-6 text-forest" />
                        <span className="text-xs font-semibold text-forest">
                          Click to upload payment screenshot
                        </span>
                        <span className="text-[11px] text-charcoal/50">
                          Supports JPG, PNG, WEBP up to 5MB
                        </span>
                      </label>
                    ) : (
                      <div className="relative inline-flex items-center gap-3 p-3 bg-cream/40 border border-beige/60 rounded-lg">
                        <img
                          src={screenshotPreview}
                          alt="Payment screenshot preview"
                          className="w-16 h-16 object-cover rounded border border-beige/60"
                        />
                        <div className="text-xs min-w-0">
                          <p className="font-semibold text-forest truncate max-w-[200px]">
                            {screenshotFile?.name}
                          </p>
                          <p className="text-[11px] text-charcoal/50">
                            {screenshotFile ? `${(screenshotFile.size / 1024).toFixed(1)} KB` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveScreenshot}
                          aria-label="Remove screenshot"
                          className="p-1.5 rounded-full bg-white border border-beige hover:bg-errorred/20 text-charcoal/70 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <input
                      id="payment-screenshot"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleScreenshotChange}
                      className="sr-only"
                    />

                    {screenshotError && (
                      <p className="text-errorred-text text-[11px] mt-1 font-medium">{screenshotError}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="utr-number"
                      className="block text-xs font-semibold text-charcoal/70 uppercase tracking-wide mb-1"
                    >
                      12-Digit UTR / UPI Transaction Reference Number *
                    </label>
                    <input
                      id="utr-number"
                      type="text"
                      maxLength={12}
                      inputMode="numeric"
                      value={utrNumber}
                      onChange={handleUtrChange}
                      placeholder="Enter 12-digit UTR number (e.g., 412345678901)"
                      className={`w-full px-4 py-2.5 text-sm font-mono rounded-md border bg-white text-charcoal transition-all duration-200 ${
                        utrError
                          ? 'border-errorred-text/50 focus:ring-1 focus:ring-errorred-text focus:border-errorred-text'
                          : 'border-beige focus:border-forest focus:ring-1 focus:ring-forest'
                      }`}
                    />
                    <p className="text-[11px] text-charcoal/60 mt-1">
                      Find the 12-digit UPI Ref ID / UTR in your GPay, PhonePe, or Paytm transaction details after paying.
                    </p>
                    {utrError && (
                      <p className="text-errorred-text text-[11px] mt-1 font-medium">{utrError}</p>
                    )}
                  </div>
                </div>
              </div>

             <div className="pt-4 border-t border-beige/40 space-y-4">
              {shippingError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{shippingError}</span>
                </div>
              )}
              {hasInvalidWeight && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>One or more products do not have a valid weight configured. Please contact support.</span>
                </div>
              )}
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-charcoal/75 bg-[#faf8f5] py-2 px-3 border border-beige/40 rounded-lg">
                <Truck className="w-4 h-4 text-forest" />
                <span>Estimated Delivery: 5–7 Business Days</span>
              </div>
              <button
                type="submit"
                disabled={isSubmitting || !!shippingError || hasInvalidWeight || !watchState}
                className="w-full py-3.5 bg-forest hover:bg-forest-light text-cream font-bold rounded-md transition-all duration-300 shadow flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" /> Placing Order...
                  </>
                ) : (
                  `Place Order ₹${grandTotal}`
                )}
              </button>
            </div>
          </form>

          {/* Order Summary */}
          <div className="lg:col-span-5 bg-white p-6 rounded-lg border border-beige/60 space-y-6 text-left">
            <h2 className="font-serif text-xl font-bold text-forest border-b border-beige/40 pb-3">
              Order Summary
            </h2>

            <div className="divide-y divide-beige/40 max-h-[300px] overflow-y-auto pr-2 space-y-3">
              {cart.map((item) => {
                const itemImg = item.image || '';
                const resolvedItemImg = itemImg && typeof itemImg === 'string' && itemImg.trim() !== ''
                  ? resolveProductImageUrl(itemImg)
                  : LOCAL_IMAGES.productFallback;

                return (
                  <div key={item.productId} className="flex gap-3 pt-3 first:pt-0">
                    <img
                      src={resolvedItemImg}
                      alt={item.name}
                      className="w-12 h-12 object-cover rounded bg-beige/10 border border-beige/20 shrink-0"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = LOCAL_IMAGES.productFallback;
                      }}
                    />
                    <div className="flex-grow min-w-0">
                      <h4 className="text-xs font-semibold text-forest leading-tight line-clamp-1">
                        {item.name}
                      </h4>
                      <p className="text-[10px] text-charcoal/50 mt-0.5">
                        Qty: {item.qty} {item.variant !== 'Default' ? `| Size: ${item.variant}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-forest shrink-0">₹{item.price * item.qty}</span>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-beige/60 space-y-2">
              <div className="flex justify-between text-xs text-charcoal/80">
                <span>Subtotal</span>
                <span>₹{subtotal}</span>
              </div>
              <div className="flex justify-between text-xs text-charcoal/80">
                <span>Total Product Weight</span>
                <span>
                  {totalWeightInGrams >= 1000 ? `${(totalWeightInGrams / 1000).toFixed(2)} kg` : `${totalWeightInGrams} g`}
                  {chargeableWeightKg > 0 ? ` (Chargeable: ${chargeableWeightKg} kg)` : ''}
                </span>
              </div>
              {watchState && shippingZone && (
                <div className="flex justify-between text-xs text-charcoal/80">
                  <span>Shipping Zone</span>
                  <span className="font-semibold text-charcoal">{shippingZone} (₹{shippingRatePerKg}/kg)</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-charcoal/80">
                <span>Shipping Charge</span>
                {shippingError ? (
                  <span className="text-errorred-text font-semibold">N/A</span>
                ) : watchState ? (
                  <span>₹{shippingCharge}</span>
                ) : (
                  <span className="text-charcoal/40 italic">Enter address to calculate</span>
                )}
              </div>
              <div className="flex justify-between text-base font-bold text-forest border-t border-beige/40 pt-3">
                <span>Grand Total</span>
                <span>₹{grandTotal}</span>
              </div>
              <div className="pt-3 mt-2 border-t border-beige/40 flex items-center gap-1.5 text-xs font-semibold text-charcoal/70">
                <Truck className="w-4 h-4 text-forest" />
                <span>Estimated Delivery: 5–7 Business Days</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
