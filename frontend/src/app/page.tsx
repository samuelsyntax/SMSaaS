'use client';

import Link from 'next/link';
import { Box, Button, Container, Grid, Stack, Typography } from '@mui/material';
import { ApartmentOutlined, ArrowForward, AutoStoriesOutlined, EventAvailableOutlined, SchoolOutlined } from '@mui/icons-material';
import { useAuthStore } from '@/lib/store';

const features = [
    { title: 'Institution portals', detail: 'Give each school its own workspace, accounts and academic calendar.', icon: ApartmentOutlined },
    { title: 'Academic records', detail: 'Organize classes, subjects, exams and grades in the same workspace.', icon: AutoStoriesOutlined },
    { title: 'Daily operations', detail: 'Track attendance, manage fee records and review school reports.', icon: EventAvailableOutlined },
];

export default function Home() {
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const destination = isAuthenticated ? '/dashboard' : '/login';
    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#f6f7f2' }}>
            <Container maxWidth="lg">
                <Stack component="header" direction="row" justifyContent="space-between" alignItems="center" sx={{ height: 82 }}>
                    <Stack component={Link} href="/" direction="row" spacing={1.25} alignItems="center" sx={{ textDecoration: 'none', color: 'inherit' }}>
                        <Box sx={{ width: 38, height: 38, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: 'primary.main', color: 'white' }}><SchoolOutlined /></Box>
                        <Typography fontWeight={800}>SMSaaS</Typography>
                    </Stack>
                    <Button component={Link} href={destination} variant="outlined">{isAuthenticated ? 'My workspace' : 'Sign in'}</Button>
                </Stack>
                <Box component="main">
                    <Grid container sx={{ overflow: 'hidden', borderRadius: { xs: 3, md: 5 }, bgcolor: '#15352b', color: '#f7f8ef', minHeight: { md: 490 } }}>
                        <Grid item xs={12} md={7} sx={{ display: 'flex', alignItems: 'center', p: { xs: 4, sm: 6, md: 8 } }}>
                            <Box>
                                <Typography component="h1" sx={{
                                    fontFamily: 'Georgia, serif', fontWeight: 400, fontSize: { xs: '2.65rem', sm: '4rem', md: '4.7rem' },
                                    lineHeight: 1.02, letterSpacing: '-0.055em', maxWidth: 610,
                                }}>
                                    One workspace for your institution
                                </Typography>
                                <Typography sx={{ mt: 3, mb: 4, color: '#c8d8cd', fontSize: { xs: '1rem', sm: '1.1rem' }, maxWidth: 450, lineHeight: 1.65 }}>
                                    Create a school portal and give staff and students access to the tools and records they need.
                                </Typography>
                                <Button component={Link} href={destination} variant="contained" size="large" endIcon={<ArrowForward />}
                                    sx={{ bgcolor: '#d9edaa', color: '#1a3025', '&:hover': { bgcolor: '#c7e28f' } }}>
                                    {isAuthenticated ? 'Open your workspace' : 'Sign in to your portal'}
                                </Button>
                            </Box>
                        </Grid>
                        <Grid item xs={12} md={5} aria-hidden="true" sx={{ display: { xs: 'none', sm: 'grid' }, placeItems: 'center', overflow: 'hidden', bgcolor: '#204838', position: 'relative', minHeight: 240 }}>
                            <Box sx={{ position: 'absolute', inset: 0, opacity: 0.45, backgroundImage: 'linear-gradient(#61816e 1px, transparent 1px), linear-gradient(90deg, #61816e 1px, transparent 1px)', backgroundSize: '36px 36px', maskImage: 'radial-gradient(ellipse, black, transparent 78%)' }} />
                            <Box sx={{ position: 'absolute', width: 280, height: 280, borderRadius: '50%', border: '1px solid #78977e', boxShadow: '0 0 0 32px #9cbd9d14, 0 0 0 64px #9cbd9d0c' }} />
                            <Box sx={{ position: 'relative', width: 154, height: 154, borderRadius: 5, bgcolor: '#d9edaa', color: '#244b3b', display: 'grid', placeItems: 'center', transform: 'rotate(-8deg)', boxShadow: '14px 18px 0 #0c2e23' }}>
                                <SchoolOutlined sx={{ fontSize: 87 }} />
                            </Box>
                        </Grid>
                    </Grid>

                    <Grid container component="section" aria-label="Portal capabilities" spacing={2.5} sx={{ py: 4 }}>
                        {features.map(({ title, detail, icon: Icon }) => (
                            <Grid key={title} item xs={12} md={4}>
                                <Box sx={{ p: 3, height: '100%', border: '1px solid #dce4dc', bgcolor: 'white', borderRadius: 3 }}>
                                    <Icon sx={{ color: 'primary.main', mb: 1 }} />
                                    <Typography component="h2" variant="h6">{title}</Typography>
                                    <Typography color="text.secondary" sx={{ mt: 0.5 }}>{detail}</Typography>
                                </Box>
                            </Grid>
                        ))}
                    </Grid>
                </Box>
            </Container>
        </Box>
    );
}
