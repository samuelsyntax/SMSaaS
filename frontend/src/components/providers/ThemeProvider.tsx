'use client';

import { createTheme, ThemeProvider as MUIThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { ReactNode } from 'react';

const theme = createTheme({
    palette: {
        mode: 'light',
        primary: {
            main: '#285241',
            light: '#e5ede4',
            dark: '#17382d',
        },
        secondary: {
            main: '#875338',
            light: '#f6e9db',
            dark: '#623b27',
        },
        background: {
            default: '#f6f6f1',
            paper: '#ffffff',
        },
        text: { primary: '#172820', secondary: '#536359' },
        divider: '#dde3da',
    },
    typography: {
        fontFamily: '"Manrope Variable", "Aptos", "Segoe UI", sans-serif',
        h1: { fontWeight: 600 },
        h2: { fontWeight: 600 },
        h3: { fontWeight: 600 },
        h4: { fontWeight: 700, letterSpacing: '-0.04em' },
        h5: { fontWeight: 600 },
        h6: { fontWeight: 600 },
    },
    shape: {
        borderRadius: 10,
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    textTransform: 'none',
                    fontWeight: 750,
                    boxShadow: 'none',
                    minHeight: 38,
                    '&:hover': { boxShadow: 'none' },
                    '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: 3 },
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    border: '1px solid #dde3da',
                    boxShadow: '0 2px 4px rgba(24, 45, 37, 0.025)',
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
        MuiOutlinedInput: {
            styleOverrides: {
                notchedOutline: { borderColor: '#849287' },
            },
        },
    },
});

export const displayFont = '"Fraunces Variable", Georgia, serif';

export function ThemeProvider({ children }: { children: ReactNode }) {
    return (
        <MUIThemeProvider theme={theme}>
            <CssBaseline />
            {children}
        </MUIThemeProvider>
    );
}
