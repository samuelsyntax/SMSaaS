'use client';

import { createTheme, ThemeProvider as MUIThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { ReactNode } from 'react';

const theme = createTheme({
    palette: {
        mode: 'light',
        primary: {
            main: '#183f34',
            light: '#e6f1e9',
            dark: '#102d26',
        },
        secondary: {
            main: '#86522e',
            light: '#fbebd6',
            dark: '#614022',
        },
        background: {
            default: '#f6f7f2',
            paper: '#ffffff',
        },
    },
    typography: {
        fontFamily: '"Inter", "Aptos", "Segoe UI", sans-serif',
        h1: { fontWeight: 600 },
        h2: { fontWeight: 600 },
        h3: { fontWeight: 600 },
        h4: { fontWeight: 700, letterSpacing: '-0.04em' },
        h5: { fontWeight: 600 },
        h6: { fontWeight: 600 },
    },
    shape: {
        borderRadius: 12,
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    textTransform: 'none',
                    fontWeight: 650,
                    boxShadow: 'none',
                    '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: 3 },
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    border: '1px solid #dce4dc',
                    boxShadow: '0 4px 12px rgba(24, 45, 37, 0.03)',
                },
            },
        },
        MuiDrawer: {
            styleOverrides: {
                paper: {
                    borderRight: 'none',
                },
            },
        },
    },
});

export function ThemeProvider({ children }: { children: ReactNode }) {
    return (
        <MUIThemeProvider theme={theme}>
            <CssBaseline />
            {children}
        </MUIThemeProvider>
    );
}
