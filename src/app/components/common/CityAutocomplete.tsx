import { useState, useRef, useEffect, useCallback } from 'react';
import { MapPin, Loader2 } from 'lucide-react';

interface City {
    name: string;
    fullName: string;
    lat: number | null;
    lon: number | null;
}

interface CityAutocompleteProps {
    value: string;
    onChange: (city: City | null) => void;
    placeholder?: string;
    className?: string;
}

// Use relative URL in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? '/api' : 'http://localhost:3001/api');

export function CityAutocomplete({
    value,
    onChange,
    placeholder = 'Выберите город...',
    className = '',
}: CityAutocompleteProps) {
    const [inputValue, setInputValue] = useState(value);
    const [cities, setCities] = useState<City[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();

    // Sync external value
    useEffect(() => {
        setInputValue(value);
    }, [value]);

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target as Node) &&
                inputRef.current &&
                !inputRef.current.contains(e.target as Node)
            ) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const searchCities = useCallback(async (query: string) => {
        if (query.length < 2) {
            setCities([]);
            setIsOpen(false);
            return;
        }

        setIsLoading(true);
        try {
            console.log('[CityAutocomplete] Searching:', query);
            const response = await fetch(
                `${API_BASE_URL}/location/cities?q=${encodeURIComponent(query)}`
            );
            if (response.ok) {
                const data = await response.json();
                console.log('[CityAutocomplete] Results:', data.cities?.length || 0);
                setCities(data.cities || []);
                setIsOpen(data.cities?.length > 0);
                setActiveIndex(-1);
            }
        } catch (error) {
            console.error('City search failed:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newValue = e.target.value;
        setInputValue(newValue);

        // Clear selection when typing
        onChange(null);

        // Debounced search
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }
        debounceRef.current = setTimeout(() => {
            searchCities(newValue);
        }, 300);
    };

    const handleSelect = (city: City) => {
        setInputValue(city.name);
        setCities([]);
        setIsOpen(false);
        onChange(city);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!isOpen || cities.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setActiveIndex(prev => (prev < cities.length - 1 ? prev + 1 : 0));
                break;
            case 'ArrowUp':
                e.preventDefault();
                setActiveIndex(prev => (prev > 0 ? prev - 1 : cities.length - 1));
                break;
            case 'Enter':
                e.preventDefault();
                if (activeIndex >= 0 && activeIndex < cities.length) {
                    handleSelect(cities[activeIndex]);
                }
                break;
            case 'Escape':
                setIsOpen(false);
                setActiveIndex(-1);
                break;
        }
    };

    return (
        <div className="relative">
            <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => cities.length > 0 && setIsOpen(true)}
                    placeholder={placeholder}
                    className={`w-full pl-10 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff3131] text-sm ${className}`}
                />
                {isLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 animate-spin" />
                )}
            </div>

            {isOpen && cities.length > 0 && (
                <div
                    ref={dropdownRef}
                    className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden"
                >
                    {cities.map((city, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => handleSelect(city)}
                            className={`w-full text-left px-4 py-3 text-sm transition-colors flex items-start gap-3 ${idx === activeIndex
                                ? 'bg-red-50 text-[#ff3131]'
                                : 'hover:bg-gray-50 text-gray-700'
                                }`}
                        >
                            <MapPin className={`w-4 h-4 mt-0.5 flex-shrink-0 ${idx === activeIndex ? 'text-[#ff3131]' : 'text-gray-400'}`} />
                            <span>{city.fullName || city.name}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export type { City };
