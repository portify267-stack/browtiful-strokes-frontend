import client from './client';
import { DEMO_MODE } from '../config/constants';

export const createOrder = async (orderData) => {
  if (DEMO_MODE) {
    const mockOrder = {
      _id: 'demo_' + Math.random().toString(36).substr(2, 9),
      ...orderData,
      paymentMethod: 'UPI_MANUAL',
      utrNumber: orderData.utrNumber,
      paymentScreenshot: '/images/fallback.svg',
      paymentStatus: 'Pending Verification',
      orderStatus: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    const existingOrders = JSON.parse(localStorage.getItem('browtiful_strokes_orders') || '[]');
    existingOrders.unshift(mockOrder);
    localStorage.setItem('browtiful_strokes_orders', JSON.stringify(existingOrders));
    
    return {
      order: mockOrder,
    };
  }

  const formData = new FormData();
  formData.append('customerName', orderData.customerName);
  formData.append('phone', orderData.phone);
  formData.append('address', JSON.stringify(orderData.address));
  formData.append('items', JSON.stringify(orderData.items));
  formData.append('utrNumber', String(orderData.utrNumber || '').trim());
  if (orderData.paymentScreenshot) {
    formData.append('paymentScreenshot', orderData.paymentScreenshot);
  }

  const response = await client.post('/orders', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data.data;
};

export const getOrderById = async (id, phone) => {
  if (DEMO_MODE) {
    const existingOrders = JSON.parse(localStorage.getItem('browtiful_strokes_orders') || '[]');
    const order = existingOrders.find((o) => o._id === id);
    return order || null;
  }

  const response = await client.get(`/orders/${id}`, { params: { phone } });
  return response.data.data;
};
