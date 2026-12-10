import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ContactSection from '../sections/ContactSection';
import Footer from '../components/layout/Footer';

describe('Embedded Google Maps Location', () => {
  const expectedEmbedUrl =
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3886.892929497551!2d80.2285!3d13.0425!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a5267793eb49fc1%3A0x23fe1f387227b0f9!2sBrowtiful%20Strokes!5e0!3m2!1sen!2sin!4v1729250000000!5m2!1sen!2sin';

  it('renders Google Maps iframe in ContactSection with exact URL and attributes', () => {
    const { container } = render(
      <MemoryRouter>
        <ContactSection />
      </MemoryRouter>
    );

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe.getAttribute('src')).toBe(expectedEmbedUrl);
    expect(iframe.getAttribute('width')).toBe('100%');
    expect(iframe.getAttribute('height')).toBe('100%');
    expect(iframe.getAttribute('title')).toBe('Browtiful Strokes Google Map Location');
    expect(iframe.getAttribute('loading')).toBe('lazy');
    expect(iframe.getAttribute('referrerpolicy')).toBe('no-referrer-when-downgrade');
    expect(iframe.className).toContain('min-h-[250px]');

    // Heading and get directions link
    expect(screen.getByText(/Find Browtiful Strokes on Google Maps/i)).toBeDefined();
    const directionsLink = screen.getByRole('link', { name: /Open in Google Maps/i });
    expect(directionsLink).toBeDefined();
    expect(directionsLink.getAttribute('href')).toContain('maps');
  });

  it('renders Footer with Google Maps location links', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    const locationSocialLink = screen.getByRole('link', { name: /View our Store Location/i });
    expect(locationSocialLink).toBeDefined();
    expect(locationSocialLink.getAttribute('href')).toContain('maps');

    const addressLink = screen.getByRole('link', { name: /Old No\. 19/i });
    expect(addressLink).toBeDefined();
    expect(addressLink.getAttribute('href')).toContain('maps');
  });
});
