import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { AppHeader } from '@/app/components/AppHeader';
import { AppFooter } from '@/app/components/AppFooter';
import { MasterServiceStep } from '@/app/components/MasterServiceStep';
import { DateTimeStep } from '@/app/components/DateTimeStep';
import { ConfirmationStep } from '@/app/components/ConfirmationStep';
import { publicAPI } from '@/services/api';

interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
}

interface Master {
    id: string;
    name: string;
    services?: Service[];
}

interface MasterServiceData {
    master: string;
    masterId: string;
    service: Service;
}

interface DateTimeContactData {
    date: Date;
    time: string;
    firstName: string;
    phone: string;
    notes: string;
}

export function BookingPage() {
    const { slug } = useParams<{ slug: string }>();
    const [currentStep, setCurrentStep] = useState(1);
    const [masterServiceData, setMasterServiceData] = useState<MasterServiceData | null>(null);
    const [dateTimeContactData, setDateTimeContactData] = useState<DateTimeContactData | null>(null);
    const [isBookingConfirmed, setIsBookingConfirmed] = useState(false);
    const [bookingId, setBookingId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [businessName, setBusinessName] = useState<string>('');
    const [masters, setMasters] = useState<Master[]>([]);
    const [services, setServices] = useState<Service[]>([]);

    useEffect(() => {
        const loadBusinessData = async () => {
            if (!slug) {
                setError('Неверная ссылка');
                setLoading(false);
                return;
            }

            try {
                // Fetch all data in parallel
                const [businessData, mastersData, servicesData] = await Promise.all([
                    publicAPI.getBusinessBySlug(slug),
                    publicAPI.getMastersBySlug(slug),
                    publicAPI.getServicesBySlug(slug),
                ]);

                setBusinessName(businessData.name || `Салон ${slug}`);
                setMasters(mastersData || []);
                setServices(servicesData || []);
                setError(null);
            } catch (err) {
                console.error('Error loading business data:', err);
                setError('Бизнес не найден или временно недоступен');
            } finally {
                setLoading(false);
            }
        };

        loadBusinessData();
    }, [slug]);

    const handleMasterServiceNext = (data: MasterServiceData) => {
        setMasterServiceData(data);
        setCurrentStep(2);
    };

    const handleDateTimeContactNext = (data: DateTimeContactData) => {
        setDateTimeContactData(data);
        setCurrentStep(3);
    };

    const handleConfirm = async () => {
        if (!slug || !masterServiceData || !dateTimeContactData) {
            alert('Не все данные заполнены');
            return;
        }

        try {
            // Format date using local timezone (not UTC) to prevent date shift
            const year = dateTimeContactData.date.getFullYear();
            const month = String(dateTimeContactData.date.getMonth() + 1).padStart(2, '0');
            const day = String(dateTimeContactData.date.getDate()).padStart(2, '0');
            const localDate = `${year}-${month}-${day}`;

            const booking = await publicAPI.createBooking(slug, {
                serviceId: masterServiceData.service.id,
                masterId: masterServiceData.masterId === 'any' ? undefined : masterServiceData.masterId,
                date: localDate,
                time: dateTimeContactData.time,
                firstName: dateTimeContactData.firstName,
                phone: dateTimeContactData.phone,
                notes: dateTimeContactData.notes,
            });

            setBookingId(booking.id);
            setIsBookingConfirmed(true);
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Ошибка при создании записи';
            alert(errorMessage);
        }
    };

    const handleNewBooking = () => {
        setCurrentStep(1);
        setMasterServiceData(null);
        setDateTimeContactData(null);
        setIsBookingConfirmed(false);
        setBookingId(null);
    };

    const handleBack = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
            if (currentStep === 3) {
                setIsBookingConfirmed(false);
            }
        }
    };

    if (loading) {
        return <div className="min-h-screen flex items-center justify-center">Загрузка...</div>;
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
                    <h2 className="text-xl font-bold text-gray-800 mb-2">Страница не найдена</h2>
                    <p className="text-gray-600 mb-4">{error}</p>
                    <p className="text-sm text-gray-500">Проверьте правильность ссылки</p>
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
                    <p className="text-gray-600 mb-4">Услуги временно недоступны</p>
                    <p className="text-sm text-gray-500">Заведение еще не добавило услуги. Пожалуйста, свяжитесь с владельцем.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
            <div className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl overflow-hidden">
                <AppHeader
                    currentStep={currentStep}
                    totalSteps={3}
                    stepTitle={
                        currentStep === 1 ? "ВЫБОР МАСТЕРА И УСЛУГИ" :
                            currentStep === 2 ? "ДАТА, ВРЕМЯ И КОНТАКТЫ" :
                                "ПОДТВЕРЖДЕНИЕ ЗАПИСИ"
                    }
                />

                <div className="relative bg-gray-50 min-h-[600px] flex flex-col">
                    <div className="relative flex-1 flex flex-col">
                        {currentStep === 1 && (
                            <MasterServiceStep
                                onNext={handleMasterServiceNext}
                                initialData={masterServiceData || undefined}
                                masters={masters}
                                services={services}
                            />
                        )}
                        {currentStep === 2 && (
                            <DateTimeStep
                                onNext={handleDateTimeContactNext}
                                initialData={dateTimeContactData || undefined}
                                onBack={handleBack}
                                serviceDuration={masterServiceData?.service.duration || 30}
                            />
                        )}
                        {currentStep === 3 && masterServiceData && dateTimeContactData && (
                            <ConfirmationStep
                                masterData={masterServiceData}
                                dateTimeData={dateTimeContactData}
                                onConfirm={handleConfirm}
                                onBack={handleBack}
                                isConfirmed={isBookingConfirmed}
                                onNewBooking={handleNewBooking}
                                bookingId={bookingId}
                                customerPhone={dateTimeContactData.phone}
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
