import client from './client';
import { DEMO_MODE } from '../config/constants';

export const createOrder = async (orderData) => {
  if (DEMO_MODE) {
    const mockOrder = {
      _id: 'demo_' + Math.random().toString(36).substr(2, 9),
      ...orderData,
      paymentMethod: 'UPI_MANUAL',
      utrNumber: orderData.utrNumber,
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

  const response = await client.post('/orders', {
    customerName: orderData.customerName,
    phone: orderData.phone,
    address: orderData.address,
    items: orderData.items,
    utrNumber: String(orderData.utrNumber || '').trim(),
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
