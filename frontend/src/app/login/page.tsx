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
        <Box component="main" sx={{ minHeight: '100dvh', display: 'grid', bgcolor: '#f6f5ee',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0, 47fr) minmax(0, 53fr)' }, p: { md: 2 }, gap: { md: 2 } }}>
            <Box sx={{ px: { xs: 2.5, sm: 5, xl: 7 }, py: { xs: 2.1, md: 3.5 }, display: 'flex', flexDirection: 'column' }}>
                <Brand />
                <Stack spacing={3.25} sx={{ width: '100%', maxWidth: 460, mx: 'auto', my: 'auto', pt: { xs: 6, md: 7 }, pb: { xs: 7, md: 9 } }}>
                    <Box>
                        <Typography component="h1" sx={{ fontFamily: displayFont, fontWeight: 525, fontSize: { xs: '2.65rem', sm: '3.3rem', xl: '3.8rem' },
                            letterSpacing: '-.05em', lineHeight: 1.02, textWrap: 'balance' }}>Sign in to your portal</Typography>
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
            </Box>
            <Box aria-hidden="true" sx={{ display: { xs: 'none', md: 'block' }, position: 'relative', overflow: 'hidden', borderRadius: '21px',
                bgcolor: '#dfd7c6', minHeight: 580 }}>
                <Image src="/images/campus-courtyard.webp" alt="" fill sizes="(min-width: 900px) 100vw, 1px"
                    style={{ objectFit: 'cover', objectPosition: '64% center' }} />
            </Box>
        </Box>
    );
}
