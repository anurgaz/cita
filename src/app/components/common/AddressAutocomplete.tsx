import { useState, useRef, useEffect, useCallback } from 'react';
import { MapPin, Loader2 } from 'lucide-react';

interface AddressSuggestion {
    address: string;
    lat: number | null;
    lon: number | null;
}

interface AddressAutocompleteProps {
    value: string;
    onChange: (address: string, coords?: { lat: number; lon: number }) => void;
    placeholder?: string;
    className?: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://api.cita.kz';

export function AddressAutocomplete({
    value,
    onChange,
    placeholder = 'Введите адрес...',
    className = '',
}: AddressAutocompleteProps) {
    const [inputValue, setInputValue] = useState(value);
    const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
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

    const searchAddress = useCallback(async (query: string) => {
        if (query.length < 2) {
            setSuggestions([]);
            setIsOpen(false);
            return;
        }

        setIsLoading(true);
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/address/search?q=${encodeURIComponent(query)}`
            );
            if (response.ok) {
                const data = await response.json();
                setSuggestions(data.suggestions || []);
                setIsOpen(data.suggestions?.length > 0);
                setActiveIndex(-1);
            }
        } catch (error) {
            console.error('Address search failed:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newValue = e.target.value;
        setInputValue(newValue);
        onChange(newValue); // Update parent immediately for manual input

        // Debounced search
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }
        debounceRef.current = setTimeout(() => {
            searchAddress(newValue);
        }, 300);
    };

    const handleSelect = (suggestion: AddressSuggestion) => {
        setInputValue(suggestion.address);
        setSuggestions([]);
        setIsOpen(false);

        const coords = suggestion.lat && suggestion.lon
            ? { lat: suggestion.lat, lon: suggestion.lon }
            : undefined;
        onChange(suggestion.address, coords);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!isOpen || suggestions.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setActiveIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0));
                break;
            case 'ArrowUp':
                e.preventDefault();
                setActiveIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1));
                break;
            case 'Enter':
                e.preventDefault();
                if (activeIndex >= 0 && activeIndex < suggestions.length) {
                    handleSelect(suggestions[activeIndex]);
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
                    onFocus={() => suggestions.length > 0 && setIsOpen(true)}
                    placeholder={placeholder}
                    className={`w-full pl-10 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff3131] text-sm ${className}`}
                />
                {isLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 animate-spin" />
                )}
            </div>

            {isOpen && suggestions.length > 0 && (
                <div
                    ref={dropdownRef}
                    className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden"
                >
                    {suggestions.map((suggestion, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => handleSelect(suggestion)}
                            className={`w-full text-left px-4 py-3 text-sm transition-colors flex items-start gap-3 ${idx === activeIndex
                                    ? 'bg-red-50 text-[#ff3131]'
                                    : 'hover:bg-gray-50 text-gray-700'
                                }`}
                        >
                            <MapPin className={`w-4 h-4 mt-0.5 flex-shrink-0 ${idx === activeIndex ? 'text-[#ff3131]' : 'text-gray-400'}`} />
                            <span>{suggestion.address}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
