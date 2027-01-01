'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import { ArrowForward, Visibility, VisibilityOff } from '@mui/icons-material';
import { useAuthStore } from '@/lib/store';
import { Brand } from '@/components/layout/Brand';
import { displayFont } from '@/components/providers/ThemeProvider';

function EntryArtwork() {
    return <Box aria-hidden="true" sx={{ display: { xs: 'none', md: 'block' }, position: 'relative', overflow: 'hidden',
        bgcolor: '#16382e', backgroundImage: 'radial-gradient(ellipse at 80% 25%, #37604c, transparent 68%)' }}>
        <Box sx={{ position: 'absolute', inset: 0,
            backgroundImage: 'linear-gradient(#c1dbc219 1px, transparent 1px), linear-gradient(90deg, #c1dbc219 1px, transparent 1px)',
            backgroundSize: '26px 26px', maskImage: 'linear-gradient(155deg, black, transparent 76%)' }} />
        <Box sx={{ position: 'absolute', top: '16%', left: '19%', width: '64%', height: '84%',
            border: '1px solid #b9d1a78c', borderBottom: 0, borderRadius: '52% 52% 0 0 / 32% 32% 0 0',
            boxShadow: '0 0 0 14px #d4e2b012, 0 0 0 29px #d4e2b00b' }}>
            <Box sx={{ position: 'absolute', inset: '11% 12% 0', border: '1px solid #acc6a785', borderBottom: 0,
                borderRadius: '52% 52% 0 0 / 30% 30% 0 0', background: 'linear-gradient(152deg, #b3d0a19c, #396955 57%, #214438)' }} />
            <Box sx={{ position: 'absolute', inset: '22% 24% 0', borderRadius: '52% 52% 0 0 / 28% 28% 0 0',
                background: 'linear-gradient(150deg, #f2e9bb, #d9e4af 60%, #a3c294)' }} />
            <Box sx={{ position: 'absolute', left: '34%', bottom: 0, width: '32%', height: '59%',
                borderRadius: '52% 52% 0 0 / 24% 24% 0 0', background: 'linear-gradient(150deg, #698f74, #1b3d32 90%)' }} />
        </Box>
        <Box sx={{ position: 'absolute', top: '10%', right: '15%', width: 7, height: 7, borderRadius: '50%',
            bgcolor: '#f4e7b4', boxShadow: '0 0 0 7px #f4e7b42c' }} />
    </Box>;
}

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
        <Box component="main" sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', justifyContent: { sm: 'center' },
            px: { xs: 2, sm: 4 }, py: { xs: 3, sm: 5 }, bgcolor: '#eef1e9',
            backgroundImage: 'radial-gradient(ellipse at 88% 14%, #f8f0de, transparent 56%)' }}>
            <Stack sx={{ width: '100%', maxWidth: { xs: 490, md: 960 }, mx: 'auto' }} spacing={{ xs: 3, md: 2.5 }}>
                <Brand compact />
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0, 38fr) minmax(0, 62fr)' },
                    bgcolor: '#fffdf8', border: '1px solid #d6dfd2', borderRadius: { xs: '18px', sm: '24px' }, overflow: 'hidden',
                    boxShadow: '0 24px 68px -36px #233d3260' }}>
                    <EntryArtwork />
                    <Stack spacing={{ xs: 2.75, md: 3.25 }} sx={{ width: '100%', maxWidth: 490, mx: 'auto',
                        px: { xs: 2.5, sm: 4, md: 5 }, py: { xs: 4, sm: 5.5, md: 7 } }}>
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
                </Box>
            </Stack>
        </Box>
    );
}
