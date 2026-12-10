import brandLogo from '../assets/images/logo/logo.png';

/**
 * Hardcoded UPI Payment Configuration
 * Replace these test/studio details with final production merchant/UPI details when needed.
 */
export const UPI_CONFIG = {
  upiId: 'nasheehasathik09@okaxis',
  payeeName: 'Nasheeha Sathik',
  displayName: 'Browtiful Strokes',
  upiPhone: '9360977952',
};

export const CONTACT_INFO = {
  brandName: 'Browtiful Strokes',
  businessType: 'Mehndi & Nails Studio and Academy',
  shortDesc: 'Premium Mehndi & Nails Studio and Academy.',
  detailedDesc: 'Browtiful Strokes is a premium Mehndi & Nails Studio and Academy based in Chennai, offering beautiful henna artistry, nail services and professional training with elegance and tradition.',
  brandLogo,
  phone: import.meta.env.VITE_CONTACT_PHONE || '+91 96771 08612',
  email: import.meta.env.VITE_CONTACT_EMAIL || 'browtifulstrokes@gmail.com',
  address: import.meta.env.VITE_CONTACT_ADDRESS || 'Old No. 19, New No. 41, 1st Floor, South Usman Road, T. Nagar, Chennai – 600017.',
  whatsappNumber: (import.meta.env.VITE_WHATSAPP_NUMBER || '919677108612').replace(/\D/g, ''),
  instagramUrl: import.meta.env.VITE_INSTAGRAM_URL || 'https://instagram.com/browtiful_strokes',
  googleMapsUrl: import.meta.env.VITE_GOOGLE_MAPS_URL || 'https://maps.app.goo.gl/V3p3ghrGpGn9zpso8',
  googleMapsEmbedUrl: import.meta.env.VITE_GOOGLE_MAPS_EMBED_URL || 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3886.892929497551!2d80.2285!3d13.0425!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a5267793eb49fc1%3A0x23fe1f387227b0f9!2sBrowtiful%20Strokes!5e0!3m2!1sen!2sin!4v1729250000000!5m2!1sen!2sin',
  whatsappMessage: "Hi Browtiful Strokes! I'm interested in your Mehendi services/products. I'd love to know more.",
  workingHours: {
    days: 'Monday – Saturday',
    time: '10:00 AM – 7:00 PM',
    sunday: 'Closed',
    formatted: 'Monday – Saturday: 10:00 AM – 7:00 PM | Sunday: Closed'
  }
};

export const DEMO_MODE = false; // Set to false to switch back to dynamic API/MongoDB mode

// Centralized API configuration: supports VITE_API_URL and VITE_API_BASE_URL with safe normalization
const RAW_API_URL = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'https://browtiful-strokes-backend-1.onrender.com').trim();
const cleanApiUrl = RAW_API_URL.replace(/\/+$/, '');

export const API_BASE_URL = cleanApiUrl.endsWith('/api/v1') ? cleanApiUrl : `${cleanApiUrl}/api/v1`;
export const MEDIA_URL = DEMO_MODE ? '' : cleanApiUrl.replace(/\/api\/v1\/?$/, '');
export const DEFAULT_WHATSAPP_MSG = encodeURIComponent(CONTACT_INFO.whatsappMessage);

