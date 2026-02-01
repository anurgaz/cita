import { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, Share2, Copy, ExternalLink } from 'lucide-react';

interface QRCodeBlockProps {
    url: string;
    title?: string;
    description?: string;
}

export function QRCodeBlock({ url, title = "QR-код для записи", description }: QRCodeBlockProps) {
    const qrRef = useRef<HTMLDivElement>(null);

    const downloadQR = () => {
        const canvas = qrRef.current?.querySelector('canvas');
        if (canvas) {
            const pngUrl = canvas.toDataURL("image/png");
            const downloadLink = document.createElement("a");
            downloadLink.href = pngUrl;
            downloadLink.download = "cita-booking-qr.png";
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
        }
    };

    const copyLink = () => {
        navigator.clipboard.writeText(url);
        alert('Ссылка скопирована!');
    };

    const shareLink = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'Запись онлайн',
                    text: 'Записывайтесь ко мне онлайн!',
                    url: url,
                });
            } catch (err) {
                console.log('Error sharing:', err);
            }
        } else {
            copyLink();
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex flex-col md:flex-row gap-8 items-center">
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm text-center" ref={qrRef}>
                    <QRCodeCanvas
                        value={url}
                        size={200}
                        level={"H"}
                        includeMargin={true}
                    />
                    <p className="mt-2 text-sm font-medium text-gray-800 font-['Geist',sans-serif]">
                        Записаться через cita
                    </p>
                </div>

                <div className="flex-1 space-y-4 text-center md:text-left">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
                        {description && <p className="text-sm text-gray-500 mt-1">{description}</p>}
                        <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#ff3131] hover:underline text-sm mt-2"
                        >
                            {url.replace(/^https?:\/\//, '')}
                            <ExternalLink className="w-3 h-3" />
                        </a>
                    </div>

                    <div className="flex flex-wrap justify-center md:justify-start gap-3">
                        <button
                            onClick={downloadQR}
                            className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
                        >
                            <Download className="w-4 h-4" />
                            Скачать фото с QR
                        </button>
                        <button
                            onClick={shareLink}
                            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                        >
                            <Share2 className="w-4 h-4" />
                            Поделиться
                        </button>
                        <button
                            onClick={copyLink}
                            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                        >
                            <Copy className="w-4 h-4" />
                            Копировать
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
