import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import { AppHeader } from '@/app/components/AppHeader';
import { ServiceSelectionStep } from '@/app/components/ServiceSelectionStep';
import { MasterDateTimeStep, type MasterDateTimeContactData } from '@/app/components/MasterDateTimeStep';
import { ConfirmationStep } from '@/app/components/ConfirmationStep';
import { publicAPI } from '@/services/api';
import { saveBooking, getPendingBookingsForBusiness, updateBookingStatus, getClientInfo } from '@/utils/clientStorage';
import { useTranslation } from '@/hooks/useTranslation';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
    categoryId?: string;
    category?: {
        id: string;
        name: string;
    } | null;
}

interface Master {
    id: string;
    name: string;
    services?: Service[];
}

interface ServiceData {
    service: Service;
}

export function BookingPage() {
    const { slug } = useParams<{ slug: string }>();
    const { executeRecaptcha } = useGoogleReCaptcha();
    const { t } = useTranslation('booking');
    const [currentStep, setCurrentStep] = useState(1);
    const [serviceData, setServiceData] = useState<ServiceData | null>(null);
    const [masterDateTimeData, setMasterDateTimeData] = useState<MasterDateTimeContactData | null>(null);
    const [isBookingConfirmed, setIsBookingConfirmed] = useState(false);
    const [bookingId, setBookingId] = useState<string | null>(null);
    const [assignedMasterName, setAssignedMasterName] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [businessName, setBusinessName] = useState<string>('');
    const [masters, setMasters] = useState<Master[]>([]);
    const [services, setServices] = useState<Service[]>([]);

    useEffect(() => {
        const loadBusinessData = async () => {
            if (!slug) {
                setError(t('errors.invalidLink'));
                setLoading(false);
                return;
            }

            try {
                // Fetch all data in one go (BusinessFullResponse includes services, masters, categories)
                const businessData = await publicAPI.getBusinessBySlug(slug);

                setBusinessName(businessData.name || `Салон ${slug}`);
                setMasters(businessData.masters || []);

                // Enrich services with category object for grouping
                const enrichedServices = (businessData.services || []).map((s: any) => {
                    const category = businessData.categories?.find(c => c.id === s.categoryId);
                    return {
                        ...s,
                        category: category ? { id: category.id, name: category.name } : null
                    };
                });

                setServices(enrichedServices);
                setError(null);
            } catch (err) {
                console.error('Error loading business data:', err);
                setError(t('errors.businessNotFound'));
            } finally {
                setLoading(false);
            }
        };

        loadBusinessData();
    }, [slug]);

    // Restore pending booking session on page load
    useEffect(() => {
        if (!slug || loading) return;

        const pendingBookings = getPendingBookingsForBusiness(slug);
        if (pendingBookings.length > 0) {
            // Restore the most recent pending booking
            const lastPending = pendingBookings[0];

            // Check if booking is less than 24 hours old
            const ageMs = Date.now() - lastPending.createdAt;
            const maxAgeMs = 24 * 60 * 60 * 1000; // 24 hours

            if (ageMs < maxAgeMs) {
                console.log('[BookingPage] Restoring pending booking:', lastPending.id);

                // Restore ID and status
                setBookingId(lastPending.id);
                setAssignedMasterName(lastPending.masterName);
                setIsBookingConfirmed(true);

                // Restore service data (needed for render)
                setServiceData({
                    service: {
                        id: 'restored-id',
                        name: lastPending.serviceName,
                        duration: 0,
                        price: 0
                    }
                });

                // Restore master/date data (needed for render)
                const clientInfo = getClientInfo();
                setMasterDateTimeData({
                    date: new Date(lastPending.date), // Convert string back to Date
                    time: lastPending.time,
                    masterId: 'restored-id',
                    master: lastPending.masterName,
                    firstName: clientInfo?.firstName || '',
                    phone: clientInfo?.phone || '',
                    notes: ''
                });

                setCurrentStep(3);
            }
        }
    }, [slug, loading]);

    const handleServiceNext = (data: ServiceData) => {
        setServiceData(data);
        setCurrentStep(2);
    };

    const handleMasterDateTimeNext = (data: MasterDateTimeContactData) => {
        setMasterDateTimeData(data);
        setCurrentStep(3);
    };

    const handleConfirm = useCallback(async (contactData?: { firstName: string; phone: string; notes: string }) => {
        if (!slug || !serviceData || !masterDateTimeData || !contactData) {
            alert(t('messages.selectServiceFirst'));
            return;
        }

        try {
            // Execute reCAPTCHA v3 verification
            let recaptchaToken: string | undefined;
            if (executeRecaptcha) {
                recaptchaToken = await executeRecaptcha('booking');
            }

            // Format date using local timezone (not UTC) to prevent date shift
            const year = masterDateTimeData.date.getFullYear();
            const month = String(masterDateTimeData.date.getMonth() + 1).padStart(2, '0');
            const day = String(masterDateTimeData.date.getDate()).padStart(2, '0');
            const localDate = `${year}-${month}-${day}`;

            const booking = await publicAPI.createBooking(slug, {
                serviceId: serviceData.service.id,
                masterId: masterDateTimeData.masterId === 'any' ? undefined : masterDateTimeData.masterId,
                date: localDate,
                time: masterDateTimeData.time,
                firstName: contactData.firstName,
                phone: contactData.phone,
                notes: contactData.notes,
                recaptchaToken,
            });

            // Update state with final contact details for display/persistence
            setMasterDateTimeData(prev => prev ? ({ ...prev, ...contactData }) : null);

            setBookingId(booking.id);
            setAssignedMasterName(booking.master.name);
            setIsBookingConfirmed(true);

            // Save booking to localStorage for session persistence
            saveBooking({
                id: booking.id,
                slug: slug,
                businessName: businessName,
                serviceName: serviceData.service.name,
                masterName: booking.master.name,
                date: localDate,
                time: masterDateTimeData.time,
                status: 'pending',
            });
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : t('messages.bookingError');
            alert(errorMessage);
        }
    }, [slug, serviceData, masterDateTimeData, executeRecaptcha, businessName]);

    const handleNewBooking = () => {
        setCurrentStep(1);
        setServiceData(null);
        setMasterDateTimeData(null);
        setIsBookingConfirmed(false);
        setBookingId(null);
        setAssignedMasterName(null);
    };

    const handleBack = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
            if (currentStep === 3) {
                setIsBookingConfirmed(false);
            }
        }
    };

    const handleStepClick = (step: number) => {
        if (step === 1) {
            // Full reset when clicking step 1
            handleNewBooking();
        } else if (step < currentStep && !isBookingConfirmed) {
            if (currentStep === 3) {
                setIsBookingConfirmed(false);
            }
            setCurrentStep(step);
        }
    };

    // Guard: Redirect to step 1 if data is missing for current step
    useEffect(() => {
        if (loading) return;

        // If step 2 but no service, reset
        if (currentStep === 2 && !serviceData) {
            console.warn('[Guard] Missing service data for step 2, resetting');
            setCurrentStep(1);
        }

        // If step 3 but no confirmation data (service or master info), reset
        if (currentStep === 3 && (!serviceData || !masterDateTimeData)) {
            console.warn('[Guard] Missing data for step 3, resetting');
            handleNewBooking();
        }
    }, [currentStep, serviceData, masterDateTimeData, loading]);

    if (loading) {
        return <div className="min-h-screen flex items-center justify-center">{t('common:loading')}</div>;
    }

    if (error) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md text-center">
                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-bold text-gray-800 mb-2">{t('errors.businessNotFound')}</h2>
                    <p className="text-gray-600 mb-4">{error}</p>
                    <p className="text-sm text-gray-500">{t('errors.invalidLink')}</p>
                </div>
            </div>
        );
    }

    if (!loading && services.length === 0) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md text-center">
                    <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-bold text-gray-800 mb-2">{businessName}</h2>
                    <p className="text-gray-600 mb-4">{t('errors.servicesUnavailable')}</p>
                    <p className="text-sm text-gray-500">{t('messages.noAvailableSlots')}</p>
                </div>
            </div>
        );
    }

    // Reassemble data for ConfirmationStep in the format it expects
    // After booking, show actual assigned master name instead of "Любой мастер"
    const confirmationMasterData = serviceData && masterDateTimeData ? {
        master: assignedMasterName || masterDateTimeData.masterName,
        masterId: masterDateTimeData.masterId,
        service: serviceData.service,
    } : null;

    const confirmationDateTimeData = masterDateTimeData ? {
        date: masterDateTimeData.date,
        time: masterDateTimeData.time,
        firstName: masterDateTimeData.firstName,
        phone: masterDateTimeData.phone,
        notes: masterDateTimeData.notes,
    } : null;

    return (
        <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
            <div className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl overflow-hidden">
                <div className="flex justify-end p-4 bg-white">
                    <LanguageSwitcher />
                </div>
                <AppHeader
                    currentStep={currentStep}
                    totalSteps={3}
                    stepTitle={
                        currentStep === 1 ? t('steps.selectService') :
                            currentStep === 2 ? t('steps.selectDateTime') :
                                t('steps.confirm')
                    }
                    onStepClick={!isBookingConfirmed ? handleStepClick : undefined}
                />

                <div className="relative bg-gray-50 min-h-[600px] flex flex-col">
                    <div className="relative flex-1 flex flex-col">
                        {currentStep === 1 && (
                            <ServiceSelectionStep
                                onNext={handleServiceNext}
                                initialData={serviceData || undefined}
                                services={services}
                            />
                        )}
                        {currentStep === 2 && serviceData && (
                            <MasterDateTimeStep
                                onNext={handleMasterDateTimeNext}
                                initialData={masterDateTimeData || undefined}
                                onBack={handleBack}
                                selectedService={serviceData.service}
                                masters={masters}
                            />
                        )}
                        {currentStep === 3 && confirmationMasterData && confirmationDateTimeData && (
                            <ConfirmationStep
                                masterData={confirmationMasterData}
                                dateTimeData={confirmationDateTimeData}
                                onConfirm={handleConfirm}
                                onBack={handleBack}
                                isConfirmed={isBookingConfirmed}
                                onNewBooking={handleNewBooking}
                                bookingId={bookingId}
                                customerPhone={masterDateTimeData?.phone}
                            />
                        )}
                    </div>
                </div>

                <div className="bg-white p-4 text-center text-sm text-gray-500">
                    Powered by Cita.kz
                </div>
            </div>
        </div>
    );
}
