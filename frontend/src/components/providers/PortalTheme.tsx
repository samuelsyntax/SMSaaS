'use client';

import { ReactNode, useMemo } from 'react';
import { alpha, createTheme, darken, getContrastRatio, ThemeProvider, useTheme } from '@mui/material/styles';
import { usePortal } from '@/lib/portal';

const accents = {
    forest: { main: '#183f34', dark: '#102d26', light: '#e6f1e9' },
    ocean: { main: '#194977', dark: '#112f4a', light: '#e4effa' },
    plum: { main: '#643968', dark: '#442349', light: '#f3e7f2' },
    slate: { main: '#374961', dark: '#253344', light: '#e8eef4' },
    terracotta: { main: '#8d4734', dark: '#63301f', light: '#f5e8e2' },
};

export function portalPalette(theme: keyof typeof accents, accent: string) {
    if (!/^#[0-9a-f]{6}$/i.test(accent)) return { ...accents[theme], contrastText: '#ffffff' };
    const contrastText = getContrastRatio(accent, '#ffffff') >= 4.5 ? '#ffffff' : '#111111';
    return { main: accent, dark: darken(accent, 0.68), light: alpha(accent, 0.14), contrastText };
}

export function portalBanner(style: 'plain' | 'gradient' | 'pattern') {
    return {
        plain: 'none',
        gradient: 'linear-gradient(120deg, transparent 35%, #ffffff32)',
        pattern: 'repeating-radial-gradient(circle at 108% 90%, #ffffff23 0px, #ffffff23 1px, transparent 2px, transparent 29px)',
    }[style];
}

export function PortalTheme({ children }: { children: ReactNode }) {
    const base = useTheme();
    const { configuration } = usePortal();
    const { theme: preset, appearance: { accent } } = configuration;
    const theme = useMemo(() => createTheme(base, { palette: { primary: portalPalette(preset, accent) } }), [base, preset, accent]);
    return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
