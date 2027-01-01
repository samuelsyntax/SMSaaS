'use client';

import { ReactNode, useMemo } from 'react';
import { createTheme, ThemeProvider, useTheme } from '@mui/material/styles';
import { usePortal } from '@/lib/portal';

const accents = {
    forest: { main: '#183f34', dark: '#102d26', light: '#e6f1e9' },
    ocean: { main: '#194977', dark: '#112f4a', light: '#e4effa' },
    plum: { main: '#643968', dark: '#442349', light: '#f3e7f2' },
    slate: { main: '#374961', dark: '#253344', light: '#e8eef4' },
    terracotta: { main: '#8d4734', dark: '#63301f', light: '#f5e8e2' },
};

export function PortalTheme({ children }: { children: ReactNode }) {
    const base = useTheme();
    const { configuration } = usePortal();
    const theme = useMemo(() => createTheme(base, { palette: { primary: accents[configuration.theme] } }), [base, configuration.theme]);
    return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
