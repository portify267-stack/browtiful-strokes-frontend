import React, { useState, useEffect } from 'react';
import { QrCode, Save, Upload, X, Loader2, CheckCircle2 } from 'lucide-react';
import {
  getPaymentSettingsApi,
  updatePaymentSettingsApi,
  getImageUrl,
} from '../services/adminApi';
import { useToast } from '../../context/ToastContext';

const AdminPaymentSettings = () => {
  const { showToast } = useToast();

  const [upiId, setUpiId] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [upiPhone, setUpiPhone] = useState('');
  const [existingQrUrl, setExistingQrUrl] = useState(null);
  const [qrFile, setQrFile] = useState(null);
  const [qrPreview, setQrPreview] = useState(null);
  const [removeFallbackQr, setRemoveFallbackQr] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      setIsLoading(true);
      try {
        const data = await getPaymentSettingsApi();
        if (data) {
          setUpiId(data.upiId || '');
          setPayeeName(data.payeeName || '');
          setDisplayName(data.displayName || '');
          setUpiPhone(data.upiPhone || '');
          setExistingQrUrl(data.fallbackQrUrl || null);
        }
      } catch (err) {
        showToast(
          err?.response?.data?.message || 'Failed to load UPI payment settings',
          'error'
        );
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (qrPreview) {
        URL.revokeObjectURL(qrPreview);
      }
    };
  }, [qrPreview]);

  const handleQrFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowed.includes(file.type)) {
      showToast('Only JPEG, PNG, or WEBP images are allowed for fallback QR.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Fallback QR image must be 5MB or less.', 'error');
      return;
    }

    if (qrPreview) URL.revokeObjectURL(qrPreview);
    setQrFile(file);
    setQrPreview(URL.createObjectURL(file));
    setRemoveFallbackQr(false);
  };

  const handleClearQr = () => {
    if (qrPreview) URL.revokeObjectURL(qrPreview);
    setQrFile(null);
    setQrPreview(null);
    setExistingQrUrl(null);
    setRemoveFallbackQr(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!upiId.trim() || !payeeName.trim()) {
      showToast('UPI ID and Payee Name are required.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const formData = new FormData();
      formData.append('upiId', upiId.trim());
      formData.append('payeeName', payeeName.trim());
      formData.append('displayName', displayName.trim());
      formData.append('upiPhone', upiPhone.trim());
      if (removeFallbackQr) {
        formData.append('removeFallbackQr', 'true');
      }
      if (qrFile) {
        formData.append('fallbackQrImage', qrFile);
      }

      const updated = await updatePaymentSettingsApi(formData);
      if (updated) {
        setUpiId(updated.upiId || upiId);
        setPayeeName(updated.payeeName || payeeName);
        setDisplayName(updated.displayName || displayName);
        setUpiPhone(updated.upiPhone ?? upiPhone);
        setExistingQrUrl(updated.fallbackQrUrl || null);
      }
      setQrFile(null);
      if (qrPreview) URL.revokeObjectURL(qrPreview);
      setQrPreview(null);
      setRemoveFallbackQr(false);

      showToast('UPI payment settings updated successfully!', 'success');
    } catch (err) {
      showToast(
        err?.response?.data?.message || 'Failed to update UPI payment settings',
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-forest border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-charcoal/60 mt-3">Loading payment settings...</p>
      </div>
    );
  }

  const displayedQr = qrPreview || (existingQrUrl ? getImageUrl(existingQrUrl) : null);

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl md:text-3xl font-serif font-bold text-charcoal flex items-center gap-2.5">
          <QrCode className="w-7 h-7 text-forest" />
          <span>UPI Payment Settings</span>
        </h1>
        <p className="text-xs md:text-sm text-charcoal/70 mt-1">
          Configure the UPI ID, Payee Name, and optional fallback QR code displayed to customers at checkout.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-cream border border-beige/80 rounded-2xl p-6 md:p-8 shadow-xs space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="settings-upi-id"
              className="block text-xs font-semibold text-charcoal/70 uppercase tracking-wider mb-1.5"
            >
              UPI ID (VPA) *
            </label>
            <input
              id="settings-upi-id"
              type="text"
              required
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g., nasheehasathik09@okaxis"
              className="w-full px-4 py-2.5 text-sm font-mono rounded-xl border border-beige bg-white text-charcoal focus:border-forest focus:ring-1 focus:ring-forest"
            />
          </div>

          <div>
            <label
              htmlFor="settings-payee-name"
              className="block text-xs font-semibold text-charcoal/70 uppercase tracking-wider mb-1.5"
            >
              Payee Name *
            </label>
            <input
              id="settings-payee-name"
              type="text"
              required
              value={payeeName}
              onChange={(e) => setPayeeName(e.target.value)}
              placeholder="e.g., Nasheeha Sathik"
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-beige bg-white text-charcoal focus:border-forest focus:ring-1 focus:ring-forest"
            />
          </div>

          <div>
            <label
              htmlFor="settings-display-name"
              className="block text-xs font-semibold text-charcoal/70 uppercase tracking-wider mb-1.5"
            >
              Store / Display Name
            </label>
            <input
              id="settings-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Browtiful Strokes"
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-beige bg-white text-charcoal focus:border-forest focus:ring-1 focus:ring-forest"
            />
          </div>

          <div>
            <label
              htmlFor="settings-upi-phone"
              className="block text-xs font-semibold text-charcoal/70 uppercase tracking-wider mb-1.5"
            >
              UPI Phone Reference
            </label>
            <input
              id="settings-upi-phone"
              type="text"
              value={upiPhone}
              onChange={(e) => setUpiPhone(e.target.value)}
              placeholder="e.g., 9360977952"
              className="w-full px-4 py-2.5 text-sm font-mono rounded-xl border border-beige bg-white text-charcoal focus:border-forest focus:ring-1 focus:ring-forest"
            />
          </div>
        </div>

        {/* Optional Fallback QR Image */}
        <div className="pt-4 border-t border-beige/60 space-y-3">
          <label
            htmlFor="settings-fallback-qr"
            className="block text-xs font-semibold text-charcoal/70 uppercase tracking-wider"
          >
            Optional Fallback Studio QR Image
          </label>
          <p className="text-xs text-charcoal/60">
            Checkout automatically generates a dynamic QR code with the exact order amount. You can optionally upload a static studio QR image as a backup.
          </p>

          {displayedQr ? (
            <div className="inline-flex items-start gap-4 p-4 bg-white border border-beige/80 rounded-xl">
              <img
                src={displayedQr}
                alt="Fallback UPI QR"
                className="w-32 h-32 object-contain rounded border border-beige/40"
              />
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-forest flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Fallback QR Active</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <label
                    htmlFor="settings-fallback-qr"
                    className="px-3 py-1.5 bg-beige/40 hover:bg-beige/70 text-charcoal font-semibold rounded-lg cursor-pointer"
                  >
                    Replace
                  </label>
                  <button
                    type="button"
                    onClick={handleClearQr}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-errorred/40 hover:bg-errorred/70 text-errorred-text font-semibold rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <label
              htmlFor="settings-fallback-qr"
              className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-beige hover:border-forest rounded-xl p-6 cursor-pointer bg-white/60 transition-colors"
            >
              <Upload className="w-6 h-6 text-forest" />
              <span className="text-xs font-semibold text-forest">
                Click to upload optional fallback QR image
              </span>
              <span className="text-[11px] text-charcoal/50">
                Supports JPG, PNG, WEBP up to 5MB
              </span>
            </label>
          )}

          <input
            id="settings-fallback-qr"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleQrFileChange}
            className="sr-only"
          />
        </div>

        <div className="pt-4 border-t border-beige/60 flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-forest hover:bg-forest-light text-cream font-bold text-xs rounded-xl shadow transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Settings...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Payment Settings</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminPaymentSettings;
