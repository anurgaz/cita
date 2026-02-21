'use client';

import { useEffect, useCallback } from 'react';
import { getTelegram, TelegramWebApp } from '@/lib/telegram';

export function useTelegram() {
    const tg = getTelegram();

    useEffect(() => {
        if (tg) {
            tg.ready();
            tg.expand();
        }
    }, [tg]);

    const haptic = useCallback(
        (type: 'light' | 'medium' | 'heavy' = 'light') => {
            tg?.HapticFeedback?.impactOccurred(type);
        },
        [tg]
    );

    const hapticSuccess = useCallback(() => {
        tg?.HapticFeedback?.notificationOccurred('success');
    }, [tg]);

    const hapticError = useCallback(() => {
        tg?.HapticFeedback?.notificationOccurred('error');
    }, [tg]);

    const showMainButton = useCallback(
        (text: string, onClick: () => void) => {
            if (!tg) return;
            tg.MainButton.setText(text);
            tg.MainButton.onClick(onClick);
            tg.MainButton.show();
        },
        [tg]
    );

    const hideMainButton = useCallback(() => {
        tg?.MainButton?.hide();
    }, [tg]);

    const showBackButton = useCallback(
        (onClick: () => void) => {
            if (!tg) return;
            tg.BackButton.onClick(onClick);
            tg.BackButton.show();
        },
        [tg]
    );

    const hideBackButton = useCallback(() => {
        tg?.BackButton?.hide();
    }, [tg]);

    return {
        tg,
        haptic,
        hapticSuccess,
        hapticError,
        showMainButton,
        hideMainButton,
        showBackButton,
        hideBackButton,
        colorScheme: tg?.colorScheme || 'light',
        themeParams: tg?.themeParams || {},
    };
}
