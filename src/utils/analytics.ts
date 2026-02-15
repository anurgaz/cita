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
    GA_MEASUREMENT_ID?: string;
    YANDEX_METRIKA_ID?: string;
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
    ym?: (id: number, method: string, ...args: any[]) => void;
  }
}

class Analytics {
  private gaInitialized = false;
  private ymInitialized = false;
  private measurementId: string | null = null;
  private yandexMetrikaId: number | null = null;

  constructor() {
    this.init();
  }

  private init() {
    // Google Analytics 4
    const envMeasurementId = (import.meta as any).env?.VITE_GA_MEASUREMENT_ID;
    const windowMeasurementId = window.GA_MEASUREMENT_ID;

    this.measurementId = windowMeasurementId && windowMeasurementId !== '%VITE_GA_MEASUREMENT_ID%'
      ? windowMeasurementId
      : envMeasurementId || null;

    if (!this.measurementId || this.measurementId.startsWith('%')) {
      console.warn('⚠️ Google Analytics: No Measurement ID configured');
    } else {
      this.loadGtagScript();
    }

    // Yandex Metrika
    const ymId = window.YANDEX_METRIKA_ID;
    if (ymId && ymId !== '%VITE_YANDEX_METRIKA_ID%') {
      this.yandexMetrikaId = parseInt(ymId);
      this.loadYandexMetrika();
    }
  }

  private loadGtagScript() {
    if (this.gaInitialized || !this.measurementId) return;

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${this.measurementId}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: any[]) {
      window.dataLayer!.push(args);
    };

    window.gtag('js', new Date());
    window.gtag('config', this.measurementId, {
      send_page_view: false,
      cookie_flags: 'SameSite=None;Secure',
    });

    this.gaInitialized = true;
    console.log('✅ Google Analytics initialized:', this.measurementId);
  }

  private loadYandexMetrika() {
    if (this.ymInitialized || !this.yandexMetrikaId) return;

    // Yandex Metrika counter code
    const ymId = this.yandexMetrikaId;
    (function (m: any, e: any, t: any, r: any, i: any, k?: any, a?: any) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments) };
      m[i].l = 1 * (new Date() as any);
      for (var j = 0; j < document.scripts.length; j++) {
        if (document.scripts[j].src === r) { return; }
      }
      k = e.createElement(t);
      a = e.getElementsByTagName(t)[0];
      k.async = 1;
      k.src = r;
      if (a && a.parentNode) {
        a.parentNode.insertBefore(k, a);
      }
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');

    window.ym?.(ymId, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: true,
      ecommerce: 'dataLayer',
    });

    this.ymInitialized = true;
    console.log('✅ Yandex Metrika initialized:', ymId);
  }

  /**
   * Track page view (GA4 + Yandex)
   */
  pageView(path: string, title?: string) {
    // Google Analytics
    if (this.gaInitialized && window.gtag) {
      window.gtag('event', 'page_view', {
        page_path: path,
        page_title: title || document.title,
      });
    }

    // Yandex Metrika
    if (this.ymInitialized && window.ym && this.yandexMetrikaId) {
      window.ym(this.yandexMetrikaId, 'hit', path, { title: title });
    }

    console.log('📊 Page View:', path);
  }

  /**
   * Track custom event (GA4 + Yandex)
   */
  event(eventName: string, params?: Record<string, any>) {
    // Google Analytics
    if (this.gaInitialized && window.gtag) {
      window.gtag('event', eventName, params);
    }

    // Yandex Metrika
    if (this.ymInitialized && window.ym && this.yandexMetrikaId) {
      window.ym(this.yandexMetrikaId, 'reachGoal', eventName, params);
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
    if (this.gaInitialized && window.gtag) {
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
    if (this.gaInitialized && window.gtag) {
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
    if (this.gaInitialized && window.gtag) {
      window.gtag('config', this.measurementId!, {
        user_id: userId,
      });
    }

    if (this.ymInitialized && window.ym && this.yandexMetrikaId) {
      window.ym(this.yandexMetrikaId, 'setUserID', userId);
    }
  }

  /**
   * Set user properties
   */
  setUserProperties(properties: Record<string, any>) {
    if (this.gaInitialized && window.gtag) {
      window.gtag('set', 'user_properties', properties);
    }

    if (this.ymInitialized && window.ym && this.yandexMetrikaId) {
      window.ym(this.yandexMetrikaId, 'userParams', properties);
    }
  }
}

// Export singleton instance
export const analytics = new Analytics();
