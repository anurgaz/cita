/**
 * Google Analytics 4 Tracking Utility
 *
 * Usage:
 * import { analytics } from '@/utils/analytics';
 *
 * analytics.pageView('/booking');
 * analytics.event('booking_completed', { service: 'Стрижка', price: 5000 });
 */

declare global {
  interface Window {
    GA_MEASUREMENT_ID?: string;
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

class Analytics {
  private initialized = false;
  private measurementId: string | null = null;

  constructor() {
    this.init();
  }

  private init() {
    // Get Measurement ID from window (set by Vite in index.html)
    const envMeasurementId = import.meta.env.VITE_GA_MEASUREMENT_ID;
    const windowMeasurementId = window.GA_MEASUREMENT_ID;

    // Replace placeholder with actual value if available
    this.measurementId = windowMeasurementId && windowMeasurementId !== '%VITE_GA_MEASUREMENT_ID%'
      ? windowMeasurementId
      : envMeasurementId || null;

    // Only initialize if we have a valid Measurement ID
    if (!this.measurementId || this.measurementId.startsWith('%')) {
      console.warn('⚠️ Google Analytics: No Measurement ID configured');
      return;
    }

    this.loadGtagScript();
  }

  private loadGtagScript() {
    if (this.initialized || !this.measurementId) return;

    // Create script tag for gtag.js
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${this.measurementId}`;
    document.head.appendChild(script);

    // Initialize dataLayer
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: any[]) {
      window.dataLayer!.push(args);
    };

    window.gtag('js', new Date());
    window.gtag('config', this.measurementId, {
      send_page_view: false, // We'll send page views manually
      cookie_flags: 'SameSite=None;Secure',
    });

    this.initialized = true;
    console.log('✅ Google Analytics initialized:', this.measurementId);
  }

  /**
   * Track page view
   */
  pageView(path: string, title?: string) {
    if (!this.initialized || !window.gtag) return;

    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title || document.title,
    });

    console.log('📊 GA Page View:', path);
  }

  /**
   * Track custom event
   */
  event(eventName: string, params?: Record<string, any>) {
    if (!this.initialized || !window.gtag) return;

    window.gtag('event', eventName, params);

    console.log('📊 GA Event:', eventName, params);
  }

  /**
   * Track booking creation
   */
  trackBooking(data: {
    businessSlug: string;
    serviceName: string;
    servicePrice: number;
    masterName?: string;
    date: string;
    time: string;
  }) {
    this.event('booking_created', {
      business_slug: data.businessSlug,
      service_name: data.serviceName,
      service_price: data.servicePrice,
      master_name: data.masterName,
      booking_date: data.date,
      booking_time: data.time,
      currency: 'KZT',
      value: data.servicePrice,
    });
  }

  /**
   * Track booking cancellation
   */
  trackBookingCancellation(bookingId: string, reason?: string) {
    this.event('booking_cancelled', {
      booking_id: bookingId,
      cancellation_reason: reason,
    });
  }

  /**
   * Track service view
   */
  trackServiceView(serviceName: string, servicePrice: number) {
    this.event('view_item', {
      currency: 'KZT',
      value: servicePrice,
      items: [
        {
          item_name: serviceName,
          price: servicePrice,
        },
      ],
    });
  }

  /**
   * Track search
   */
  trackSearch(searchTerm: string) {
    this.event('search', {
      search_term: searchTerm,
    });
  }

  /**
   * Set user ID (for logged-in users)
   */
  setUserId(userId: string) {
    if (!this.initialized || !window.gtag) return;

    window.gtag('config', this.measurementId!, {
      user_id: userId,
    });
  }

  /**
   * Set user properties
   */
  setUserProperties(properties: Record<string, any>) {
    if (!this.initialized || !window.gtag) return;

    window.gtag('set', 'user_properties', properties);
  }
}

// Export singleton instance
export const analytics = new Analytics();
