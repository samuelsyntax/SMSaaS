'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, FormControl, FormLabel, IconButton, InputAdornment, OutlinedInput, Stack, Typography } from '@mui/material';
import { ArrowForward, Visibility, VisibilityOff } from '@mui/icons-material';
import { useAuthStore } from '@/lib/store';
import { Brand } from '@/components/layout/Brand';
import { displayFont } from '@/components/providers/ThemeProvider';

export default function LoginPage() {
    const router = useRouter();
    const { login, isLoading, error, clearError } = useAuthStore();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [ready, setReady] = useState(false);

    useEffect(() => setReady(true), []);

    async function submit(event: FormEvent) {
        event.preventDefault();
        try {
            await login(email.trim(), password);
            router.replace('/dashboard');
        } catch {
            // The store exposes the error through the form alert.
        }
    }

    return (
        <Box component="main" sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center',
            px: { xs: 2, sm: 3 }, py: { xs: 4, sm: 6 }, bgcolor: '#f0f2eb' }}>
            <Stack spacing={3} alignItems="center" sx={{ width: '100%', maxWidth: 474 }}>
                <Brand />
                <Box sx={{ width: '100%', bgcolor: '#fffefa', border: '1px solid #d8e1d5',
                    borderRadius: '20px', overflow: 'hidden', boxShadow: '0 14px 44px #243c2a0d' }}>
                    <Box sx={{ px: { xs: 2.75, sm: 4.5 }, pt: { xs: 3.5, sm: 4.5 }, pb: { xs: 3, sm: 3.75 } }}>
                        <Typography component="h1" sx={{ fontFamily: displayFont, fontSize: { xs: '2rem', sm: '2.5rem' },
                            letterSpacing: '-.055em', fontWeight: 550, lineHeight: 1.05 }}>
                            Sign in to your portal
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25, lineHeight: 1.65 }}>
                            Use the account provided by your institution.
                        </Typography>
                        <Stack component="form" method="post" onSubmit={submit} spacing={2} sx={{ mt: 3.25 }}>
                            {error && <Alert severity="error" onClose={clearError}>{error}</Alert>}
                            <FormControl fullWidth disabled={!ready}>
                                <FormLabel htmlFor="login-email" sx={{ mb: 0.75, color: 'text.primary', fontSize: '0.875rem', fontWeight: 750 }}>
                                    Email Address
                                </FormLabel>
                                <OutlinedInput id="login-email" type="email" name="email" required value={email}
                                    placeholder="you@school.edu" autoComplete="username"
                                    sx={{ '& input::placeholder': { color: 'text.secondary', opacity: 1 } }}
                                    onChange={(event) => { setEmail(event.target.value); clearError(); }} />
                            </FormControl>
                            <FormControl fullWidth disabled={!ready}>
                                <FormLabel htmlFor="login-password" sx={{ mb: 0.75, color: 'text.primary', fontSize: '0.875rem', fontWeight: 750 }}>
                                    Password
                                </FormLabel>
                                <OutlinedInput id="login-password" name="password" required value={password}
                                    type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                                    onChange={(event) => { setPassword(event.target.value); clearError(); }}
                                    endAdornment={<InputAdornment position="end">
                                        <IconButton type="button" edge="end" disabled={!ready}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                                            {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                                        </IconButton>
                                    </InputAdornment>} />
                            </FormControl>
                            <Button type="submit" variant="contained" size="large" disabled={!ready || isLoading}
                                endIcon={<ArrowForward />} sx={{ minHeight: 50, bgcolor: 'primary.dark' }}>
                                {isLoading ? 'Signing in…' : 'Sign In'}
                            </Button>
                        </Stack>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ px: { xs: 2.75, sm: 4.5 }, py: 2,
                        borderTop: '1px solid', borderColor: 'divider', bgcolor: '#f6f7f1' }}>
                        <Box component="span" sx={{ fontWeight: 800, color: 'text.primary' }}>Need access?</Box>{' '}
                        Contact your institution’s administrator.
                    </Typography>
                </Box>
            </Stack>
        </Box>
    );
}
