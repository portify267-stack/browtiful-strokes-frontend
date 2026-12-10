import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { checkoutSchema } from '../validation/checkoutSchema';
import Checkout from '../pages/Checkout';
import { CartProvider } from '../context/CartContext';
import { ToastProvider } from '../context/ToastContext';
import { UPI_CONFIG } from '../config/constants';
import { buildUpiDeepLink } from '../utils/upiUtils';
import * as orderApi from '../api/orderApi';

describe('Checkout Form Validation (Zod Schema)', () => {
  const validData = {
    customerName: 'Priya Sharma',
    phone: '9876543210',
    street: '12 Temple View Lane, T. Nagar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    zip: '600017',
    country: 'India',
  };

  it('should accept valid customer checkout information', () => {
    const result = checkoutSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.customerName).toBe('Priya Sharma');
      expect(result.data.country).toBe('India');
    }
  });

  it('should reject when customer name is too short', () => {
    const invalid = { ...validData, customerName: 'A' };
    const result = checkoutSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    expect(result.error.issues[0].message).toContain('Name must be at least 2 characters');
  });

  it('should reject invalid phone numbers', () => {
    const invalid = { ...validData, phone: '123' };
    const result = checkoutSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('should reject when street address is under 5 characters', () => {
    const invalid = { ...validData, street: 'St' };
    const result = checkoutSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    expect(result.error.issues[0].message).toContain('Street address must be at least 5 characters');
  });

  it('should reject when city or state is missing', () => {
    const invalid = { ...validData, city: '' };
    const result = checkoutSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('should reject when postal code is invalid or missing', () => {
    const invalid = { ...validData, zip: '12' };
    const result = checkoutSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});

import { calculateShipping } from '../utils/shippingUtils';

describe('Weight-Based Shipping Calculation (Chennai, Other TN, Other States)', () => {
  describe('Chennai (₹60 per kg)', () => {
    it('calculates 1 kg = ₹60', () => {
      const result = calculateShipping(1000, 'Tamil Nadu', 'Chennai');
      expect(result.chargeableWeightKg).toBe(1);
      expect(result.shippingRatePerKg).toBe(60);
      expect(result.shippingCharge).toBe(60);
      expect(result.shippingZone).toBe('Chennai');
    });

    it('calculates 2 kg = ₹120', () => {
      const result = calculateShipping(2000, 'Tamil Nadu', 'Chennai');
      expect(result.chargeableWeightKg).toBe(2);
      expect(result.shippingRatePerKg).toBe(60);
      expect(result.shippingCharge).toBe(120);
    });

    it('calculates 3 kg = ₹180', () => {
      const result = calculateShipping(3000, 'Tamil Nadu', 'Chennai');
      expect(result.chargeableWeightKg).toBe(3);
      expect(result.shippingCharge).toBe(180);
    });
  });

  describe('Other Tamil Nadu districts (₹80 per kg)', () => {
    it('calculates 1 kg = ₹80', () => {
      const result = calculateShipping(1000, 'Tamil Nadu', 'Coimbatore');
      expect(result.chargeableWeightKg).toBe(1);
      expect(result.shippingRatePerKg).toBe(80);
      expect(result.shippingCharge).toBe(80);
      expect(result.shippingZone).toBe('Tamil Nadu');
    });

    it('calculates 2 kg = ₹160', () => {
      const result = calculateShipping(2000, 'Tamil Nadu', 'Madurai');
      expect(result.chargeableWeightKg).toBe(2);
      expect(result.shippingRatePerKg).toBe(80);
      expect(result.shippingCharge).toBe(160);
    });

    it('calculates 3 kg = ₹240', () => {
      const result = calculateShipping(3000, 'Tamil Nadu', 'Salem');
      expect(result.chargeableWeightKg).toBe(3);
      expect(result.shippingCharge).toBe(240);
    });
  });

  describe('Other Indian States (₹110 per kg)', () => {
    it('calculates 1 kg = ₹110', () => {
      const result = calculateShipping(1000, 'Karnataka', 'Bengaluru');
      expect(result.chargeableWeightKg).toBe(1);
      expect(result.shippingRatePerKg).toBe(110);
      expect(result.shippingCharge).toBe(110);
      expect(result.shippingZone).toBe('Other States');
    });

    it('calculates 2 kg = ₹220', () => {
      const result = calculateShipping(2000, 'Maharashtra', 'Mumbai');
      expect(result.chargeableWeightKg).toBe(2);
      expect(result.shippingRatePerKg).toBe(110);
      expect(result.shippingCharge).toBe(220);
    });

    it('calculates 3 kg = ₹330', () => {
      const result = calculateShipping(3000, 'Delhi', 'New Delhi');
      expect(result.chargeableWeightKg).toBe(3);
      expect(result.shippingCharge).toBe(330);
    });
  });

  describe('Multi-product order total weight & fractional weights', () => {
    it('calculates shipping based on combined total order weight', () => {
      // 3 items: 500g, 250g, 250g = 1000g (1 kg)
      const items = [{ weight: 500, qty: 1 }, { weight: 250, qty: 2 }];
      const totalWeightInGrams = items.reduce((sum, i) => sum + i.weight * i.qty, 0);
      expect(totalWeightInGrams).toBe(1000);

      const chennai = calculateShipping(totalWeightInGrams, 'Tamil Nadu', 'Chennai');
      expect(chennai.shippingCharge).toBe(60);

      const otherTN = calculateShipping(totalWeightInGrams, 'Tamil Nadu', 'Trichy');
      expect(otherTN.shippingCharge).toBe(80);

      const otherState = calculateShipping(totalWeightInGrams, 'Kerala', 'Kochi');
      expect(otherState.shippingCharge).toBe(110);
    });

    it('handles fractional weights correctly rounding up to nearest kg with min 1kg', () => {
      // 250g (under 1kg) -> 1kg chargeable
      const under1kg = calculateShipping(250, 'Tamil Nadu', 'Chennai');
      expect(under1kg.chargeableWeightKg).toBe(1);
      expect(under1kg.shippingCharge).toBe(60);

      // 1200g (1.2kg) -> 2kg chargeable
      const over1kg = calculateShipping(1200, 'Karnataka', 'Bengaluru');
      expect(over1kg.chargeableWeightKg).toBe(2);
      expect(over1kg.shippingCharge).toBe(220);
    });
  });
});

vi.mock('../api/orderApi', () => ({
  createOrder: vi.fn(),
}));

describe('UPI Deep Link Builder', () => {
  it('builds a valid upi://pay link with nasheehasathik09@okaxis and shipping-inclusive total', () => {
    const upiUrl = buildUpiDeepLink({
      upiId: UPI_CONFIG.upiId,
      payeeName: UPI_CONFIG.payeeName,
      amount: 360,
      note: 'Browtiful Strokes Order',
    });

    expect(upiUrl.startsWith('upi://pay?')).toBe(true);
    const parsed = new URL(upiUrl);
    expect(parsed.searchParams.get('pa')).toBe('nasheehasathik09@okaxis');
    expect(parsed.searchParams.get('pn')).toBe('Nasheeha Sathik');
    expect(parsed.searchParams.get('am')).toBe('360.00');
    expect(parsed.searchParams.get('cu')).toBe('INR');
    expect(parsed.searchParams.get('tn')).toBe('Browtiful Strokes Order');
  });
});

describe('Checkout UPI Payment & Proof Submission Flow', () => {
  const sampleCart = [
    {
      productId: '507f1f77bcf86cd799439011',
      name: 'Luxury Henna Powder - 250g',
      variant: '250g',
      price: 150,
      qty: 2,
      stock: 10,
      weight: 250,
    },
  ];

  const fillShippingForm = () => {
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Priya Sharma' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/Street Address/i), { target: { value: '12 Temple View Lane' } });
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Chennai' } });
    fireEvent.change(screen.getByLabelText(/State/i), { target: { value: 'Tamil Nadu' } });
    fireEvent.change(screen.getByLabelText(/PIN Code/i), { target: { value: '600017' } });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.scrollTo = vi.fn();
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview-url');
    URL.revokeObjectURL = vi.fn();
  });

  it('requires payment screenshot and valid 12-digit UTR before submitting', async () => {
    localStorage.setItem('browtiful_strokes_cart', JSON.stringify(sampleCart));

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <ToastProvider>
          <CartProvider>
            <Checkout />
          </CartProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    fillShippingForm();

    // Enter invalid 6-digit UTR and no screenshot
    fireEvent.change(screen.getByLabelText(/12-Digit UTR/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Place Order ₹360/i }));

    await waitFor(() => {
      expect(screen.getByText(/Payment screenshot is required/i)).toBeDefined();
      expect(screen.getByText(/Please enter a valid 12-digit UTR/i)).toBeDefined();
    });
    expect(orderApi.createOrder).not.toHaveBeenCalled();
  });

  it('renders UPI deep link with shipping-inclusive total and submits screenshot + 12-digit UTR', async () => {
    localStorage.setItem('browtiful_strokes_cart', JSON.stringify(sampleCart));

    orderApi.createOrder.mockResolvedValue({
      order: {
        _id: 'order_12345',
        customerName: 'Priya Sharma',
        phone: '9876543210',
        subtotal: 300,
        shippingCharge: 60,
        totalAmount: 360,
        utrNumber: '412345678901',
        paymentStatus: 'Pending Verification',
      },
    });

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <ToastProvider>
          <CartProvider>
            <Routes>
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order-success" element={<div data-testid="order-success-page">Order Success</div>} />
            </Routes>
          </CartProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    fillShippingForm();

    // Verify UPI deep link includes nasheehasathik09@okaxis and shipping-inclusive total 360.00
    await waitFor(() => {
      const upiLink = screen.getByRole('link', { name: /Pay ₹360 via UPI App/i });
      expect(upiLink.getAttribute('href')).toContain('pa=nasheehasathik09%40okaxis');
      expect(upiLink.getAttribute('href')).toContain('am=360.00');
    });

    const mockFile = new File(['dummy-image'], 'payment.png', { type: 'image/png' });
    const fileInput = document.getElementById('payment-screenshot');
    fireEvent.change(fileInput, { target: { files: [mockFile] } });

    fireEvent.change(screen.getByLabelText(/12-Digit UTR/i), { target: { value: '412345678901' } });

    const submitBtn = screen.getByRole('button', { name: /Place Order ₹360/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(orderApi.createOrder).toHaveBeenCalledTimes(1);
    });

    expect(orderApi.createOrder).toHaveBeenCalledWith({
      customerName: 'Priya Sharma',
      phone: '9876543210',
      address: {
        street: '12 Temple View Lane',
        city: 'Chennai',
        state: 'Tamil Nadu',
        zip: '600017',
        country: 'India',
      },
      items: [{ productId: '507f1f77bcf86cd799439011', qty: 2 }],
      subtotal: 300,
      shippingCharge: 60,
      totalAmount: 360,
      utrNumber: '412345678901',
      paymentScreenshot: mockFile,
    });

    await waitFor(() => {
      expect(screen.getByTestId('order-success-page')).toBeDefined();
    });
  });
});

