'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import { ArrowBack, ArrowForward, SchoolOutlined, Visibility, VisibilityOff } from '@mui/icons-material';
import { useAuthStore } from '@/lib/store';

export default function LoginPage() {
    const router = useRouter();
    const { login, isLoading, error, clearError } = useAuthStore();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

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
        <Box component="main" sx={{ minHeight: '100vh', display: 'grid', bgcolor: 'white', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <Box sx={{ p: { xs: 3, sm: 5, md: 7 }, display: 'flex', flexDirection: 'column', minHeight: { xs: '100vh', md: 'auto' } }}>
                <Button component={Link} href="/" startIcon={<ArrowBack />} sx={{ alignSelf: 'flex-start' }}>SMSaaS home</Button>
                <Stack spacing={3} sx={{ width: '100%', maxWidth: 410, mx: 'auto', my: 'auto', py: 5 }}>
                    <Box sx={{ width: 50, height: 50, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: 'primary.light', color: 'primary.main' }}><SchoolOutlined /></Box>
                    <Box>
                        <Typography component="h1" variant="h4">Sign in to your portal</Typography>
                        <Typography color="text.secondary" sx={{ mt: 1 }}>Use the account provided by your institution.</Typography>
                    </Box>
                    {error && <Alert severity="error" onClose={clearError}>{error}</Alert>}
                    <Stack component="form" onSubmit={submit} spacing={2}>
                        <TextField label="Email Address" type="email" required value={email} onChange={(event) => { setEmail(event.target.value); clearError(); }} autoComplete="username" />
                        <TextField label="Password" required type={showPassword ? 'text' : 'password'} inputProps={{ 'aria-label': 'Password' }}
                            value={password} onChange={(event) => { setPassword(event.target.value); clearError(); }} autoComplete="current-password"
                            InputProps={{ endAdornment: <InputAdornment position="end">
                                <IconButton type="button" edge="end" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                                    {showPassword ? <VisibilityOff /> : <Visibility />}
                                </IconButton>
                            </InputAdornment> }}
                        />
                        <Button type="submit" variant="contained" size="large" disabled={isLoading} endIcon={<ArrowForward />}>
                            {isLoading ? 'Signing in…' : 'Sign In'}
                        </Button>
                    </Stack>
                </Stack>
            </Box>
            <Box aria-hidden="true" sx={{ display: { xs: 'none', md: 'grid' }, placeItems: 'center', p: 6, bgcolor: '#17392e', color: '#f6f7ee', backgroundImage: 'repeating-radial-gradient(circle at 110% 80%, #b7d6b321 0px, #b7d6b321 1px, transparent 2px, transparent 27px)' }}>
                <Box sx={{ maxWidth: 380 }}>
                    <SchoolOutlined sx={{ fontSize: 58, color: '#d9edaa', mb: 3 }} />
                    <Typography sx={{ fontFamily: 'Georgia, serif', fontSize: 'clamp(3rem, 5vw, 5rem)', lineHeight: 0.98, letterSpacing: '-0.055em' }}>Your school portal</Typography>
                </Box>
            </Box>
        </Box>
    );
}
