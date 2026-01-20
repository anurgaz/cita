import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { AppHeader } from '@/app/components/AppHeader';
import { AppFooter } from '@/app/components/AppFooter';
import { MasterServiceStep } from '@/app/components/MasterServiceStep';
import { DateTimeStep } from '@/app/components/DateTimeStep';
import { ConfirmationStep } from '@/app/components/ConfirmationStep';

interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
}

interface MasterServiceData {
    master: string;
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
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [businessName, setBusinessName] = useState<string>('');

    useEffect(() => {
        // Здесь мы будем загружать данные бизнеса по slug
        // api.getBusinessBySlug(slug).then(...)
        console.log('Loading business:', slug);
        // Имитация загрузки
        setTimeout(() => {
            setBusinessName(`Салон ${slug}`);
            setLoading(false);
        }, 1000);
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
        try {
            // Здесь будет вызов API для создания бронирования
            // await api.createBooking(slug, ...)

            setIsBookingConfirmed(true);
            alert('Запись подтверждена! Вам отправлено уведомление в WhatsApp.');
        } catch (err) {
            alert('Ошибка при создании записи');
        }
    };

    const handleNewBooking = () => {
        setCurrentStep(1);
        setMasterServiceData(null);
        setDateTimeContactData(null);
        setIsBookingConfirmed(false);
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
        return <div className="min-h-screen flex items-center justify-center text-red-500">{error}</div>;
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
