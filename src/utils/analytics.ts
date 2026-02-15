/**
 * Enhanced Analytics Utility - Google Analytics 4 + Yandex Metrika
 *
 * Usage:
 * import { analytics } from '@/utils/analytics';
 *
 * analytics.pageView('/booking', 'Booking Page');
 * analytics.event('booking_completed', { service: 'Стрижка', price: 5000 });
 * analytics.trackConversion('registration_completed');
 */

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
    ym?: (id: number, method: string, ...args: any[]) => void;
  }
}

class Analytics {
  private ymId: number | null = null;

  constructor() {
    this.init();
  }

  private init() {
    // Get Yandex Metrika ID from environment
    const ymIdStr = (import.meta as any).env?.VITE_YANDEX_METRIKA_ID;
    this.ymId = ymIdStr ? parseInt(ymIdStr) : null;

    console.log('📊 Analytics initialized (using static tags from index.html)');
  }

  /**
   * Track page view (GA4 + Yandex)
   */
  pageView(path: string, title?: string) {
    // Google Analytics
    if (window.gtag) {
      window.gtag('event', 'page_view', {
        page_path: path,
        page_title: title || document.title,
      });
    }

    // Yandex Metrika
    if (window.ym && this.ymId) {
      window.ym(this.ymId, 'hit', path, { title: title });
    }

    console.log('📊 Page View:', path);
  }

  /**
   * Track custom event (GA4 + Yandex)
   */
  event(eventName: string, params?: Record<string, any>) {
    // Google Analytics
    if (window.gtag) {
      window.gtag('event', eventName, params);
    }

    // Yandex Metrika
    if (window.ym && this.ymId) {
      window.ym(this.ymId, 'reachGoal', eventName, params);
    }

    console.log('📊 Event:', eventName, params);
  }

  /**
   * Track conversions (important goals)
   */
  trackConversion(conversionName: string, params?: Record<string, any>) {
    this.event(conversionName, { ...params, conversion: true });
    console.log('🎯 Conversion:', conversionName);
  }

  /**
   * Track business registration (KEY CONVERSION)
   */
  trackBusinessRegistration(data: {
    businessName: string;
    email: string;
    phone: string;
    slug: string;
  }) {
    this.trackConversion('business_registered', {
      business_name: data.businessName,
      business_slug: data.slug,
      category: 'registration',
    });

    // E-commerce event
    if (window.gtag) {
      window.gtag('event', 'sign_up', {
        method: 'email',
      });
    }
  }

  /**
   * Track booking creation (KEY CONVERSION)
   */
  trackBooking(data: {
    businessSlug: string;
    serviceName: string;
    servicePrice: number;
    masterName?: string;
    date: string;
    time: string;
  }) {
    this.trackConversion('booking_created', {
      business_slug: data.businessSlug,
      service_name: data.serviceName,
      service_price: data.servicePrice,
      master_name: data.masterName,
      booking_date: data.date,
      booking_time: data.time,
      currency: 'KZT',
      value: data.servicePrice,
    });

    // E-commerce purchase event
    if (window.gtag) {
      window.gtag('event', 'purchase', {
        currency: 'KZT',
        value: data.servicePrice,
        items: [{
          item_name: data.serviceName,
          price: data.servicePrice,
        }],
      });
    }
  }

  /**
   * Track CTA button clicks
   */
  trackCTAClick(buttonName: string, location: string) {
    this.event('cta_click', {
      button_name: buttonName,
      click_location: location,
    });
  }

  /**
   * Track demo link clicks
   */
  trackDemoClick(demoType: 'client' | 'provider') {
    this.trackConversion('demo_clicked', {
      demo_type: demoType,
    });
  }

  /**
   * Track form interactions
   */
  trackFormStart(formName: string) {
    this.event('form_start', { form_name: formName });
  }

  trackFormSubmit(formName: string, success: boolean) {
    this.event('form_submit', {
      form_name: formName,
      success: success,
    });
  }

  /**
   * Track errors
   */
  trackError(errorType: string, errorMessage: string, fatal: boolean = false) {
    this.event('error', {
      error_type: errorType,
      error_message: errorMessage,
      fatal: fatal,
    });
  }

  /**
   * Track service view
   */
  trackServiceView(serviceName: string, servicePrice: number) {
    this.event('view_item', {
      currency: 'KZT',
      value: servicePrice,
      items: [{
        item_name: serviceName,
        price: servicePrice,
      }],
    });
  }

  /**
   * Track search
   */
  trackSearch(searchTerm: string) {
    this.event('search', { search_term: searchTerm });
  }

  /**
   * Track time spent on page (engagement)
   */
  trackTimeOnPage(pageName: string, seconds: number) {
    this.event('engagement', {
      page_name: pageName,
      time_seconds: seconds,
    });
  }

  /**
   * Track scroll depth
   */
  trackScrollDepth(depth: number) {
    this.event('scroll', {
      percent_scrolled: depth,
    });
  }

  /**
   * Set user ID (for logged-in users)
   */
  setUserId(userId: string) {
    if (window.gtag) {
      window.gtag('set', { user_id: userId });
    }

    if (window.ym && this.ymId) {
      window.ym(this.ymId, 'setUserID', userId);
    }
  }

  /**
   * Set user properties
   */
  setUserProperties(properties: Record<string, any>) {
    if (window.gtag) {
      window.gtag('set', 'user_properties', properties);
    }

    if (window.ym && this.ymId) {
      window.ym(this.ymId, 'userParams', properties);
    }
  }
}

// Export singleton instance
export const analytics = new Analytics();
