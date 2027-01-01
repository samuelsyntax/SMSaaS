'use client';

import Image from 'next/image';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';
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
        <Box sx={{ minHeight: '100dvh', bgcolor: '#f6f5ee', px: { xs: 2.5, sm: 5, xl: 7 }, pb: { xs: 3, md: 6 } }}>
            <Box sx={{ maxWidth: 1360, mx: 'auto' }}>
                <Box component="header" sx={{ display: 'flex', alignItems: 'center', minHeight: { xs: 68, md: 88 },
                    borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Brand />
                </Box>
                <Box component="main" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0, 56fr) minmax(0, 44fr)' },
                    alignItems: 'center', gap: { xs: 4, md: 5.5, lg: 8 }, pt: { xs: 4, sm: 6, md: 5.5 } }}>
                    <Stack spacing={3} sx={{ maxWidth: 460, width: '100%', mx: 'auto', order: { md: 1 }, pb: { md: 2 } }}>
                        <Box>
                            <Typography component="h1" sx={{ fontFamily: displayFont, fontWeight: 525, fontSize: { xs: '2.5rem', sm: '2.85rem', md: '3.2rem' },
                                letterSpacing: '-.055em', lineHeight: 1.02 }}>Sign in to your portal</Typography>
                            <Typography color="text.secondary" sx={{ mt: 1.4, lineHeight: 1.65 }}>Use the account provided by your institution.</Typography>
                        </Box>
                        {error && <Alert severity="error" onClose={clearError}>{error}</Alert>}
                        <Stack component="form" onSubmit={submit} spacing={2}>
                            <TextField label="Email Address" type="email" required disabled={!ready} value={email} onChange={(event) => { setEmail(event.target.value); clearError(); }}
                                autoComplete="username" sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' } }} />
                            <TextField label="Password" required disabled={!ready} type={showPassword ? 'text' : 'password'} inputProps={{ 'aria-label': 'Password' }}
                                value={password} onChange={(event) => { setPassword(event.target.value); clearError(); }} autoComplete="current-password"
                                sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' } }}
                                InputProps={{ endAdornment: <InputAdornment position="end">
                                    <IconButton type="button" edge="end" disabled={!ready} aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                                        {showPassword ? <VisibilityOff /> : <Visibility />}
                                    </IconButton>
                                </InputAdornment> }}
                            />
                            <Button type="submit" variant="contained" size="large" disabled={!ready || isLoading} endIcon={<ArrowForward />}
                                sx={{ minHeight: 51, bgcolor: 'primary.dark', '& .MuiButton-endIcon': { ml: 'auto' } }}>
                                {isLoading ? 'Signing in…' : 'Sign In'}
                            </Button>
                        </Stack>
                        <Box sx={{ pt: 2.1, borderTop: '1px solid', borderColor: 'divider' }}>
                            <Typography variant="body2" color="text.secondary">Need access? Contact your institution’s administrator.</Typography>
                        </Box>
                    </Stack>

                    <Box component="figure" sx={{ m: 0, maxWidth: { xs: 460, md: 'none' }, width: '100%', mx: 'auto' }}>
                        <Box sx={{ position: 'relative', overflow: 'hidden', bgcolor: '#d7c4ac', borderRadius: { xs: '14px', md: '22px' },
                            aspectRatio: { xs: '1.9', md: '1.16', lg: '1.30' } }}>
                            <Image src="/images/oxford-courtyard.webp" alt="Visitors walking through a stone courtyard in Oxford"
                                fill sizes="(min-width: 1440px) 740px, (min-width: 900px) 55vw, (min-width: 520px) 460px, 92vw"
                                style={{ objectFit: 'cover', objectPosition: '59% 83%' }} />
                        </Box>
                        <Box component="figcaption" sx={{ mt: 1.1, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5,
                            fontSize: '0.75rem', color: 'text.secondary' }}>
                            <span>University courtyard, Oxford</span>
                            <Box component="a" href="https://unsplash.com/photos/1JlRzC2lawg" sx={{ color: 'inherit', textUnderlineOffset: 3 }}>
                                Photo by MChe Lee
                            </Box>
                        </Box>
                    </Box>
                </Box>
            </Box>
        </Box>
    );
}
