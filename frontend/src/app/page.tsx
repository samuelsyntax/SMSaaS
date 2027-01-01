'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Box, Button, Container, Stack, Typography } from '@mui/material';
import { ArrowForward, ArrowOutward, CalendarMonthOutlined, HubOutlined, MenuBookOutlined } from '@mui/icons-material';
import { Brand } from '@/components/layout/Brand';
import { displayFont } from '@/components/providers/ThemeProvider';
import { useAuthStore } from '@/lib/store';

const capabilities = [
    { title: 'Your own portal', detail: 'Set your identity, organize the navigation, and give each role its own sections and checklists.', icon: HubOutlined },
    { title: 'Teaching and learning', detail: 'Manage enrollment, organize classes or courses, and publish assessments and results.', icon: MenuBookOutlined },
    { title: 'Everyday operations', detail: 'Record attendance, issue invoices, track payments, and review institutional reports.', icon: CalendarMonthOutlined },
];

export default function Home() {
    const signedIn = useAuthStore((state) => state.isAuthenticated);
    const destination = signedIn ? '/dashboard' : '/login';
    return <Box sx={{ minHeight: '100dvh', bgcolor: '#f6f5ee' }}>
        <Container maxWidth={false} sx={{ maxWidth: 1440, px: { xs: 2.5, sm: 5, xl: 7 } }}>
            <Stack component="header" direction="row" alignItems="center" justifyContent="space-between" gap={2}
                sx={{ minHeight: { xs: 68, md: 88 }, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Brand />
                <Stack component="nav" aria-label="Main navigation" direction="row" alignItems="center" spacing={{ xs: 1, sm: 3 }}>
                    <Button component="a" href="#capabilities" color="inherit" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Capabilities</Button>
                    <Button component={Link} href={destination} variant="outlined" endIcon={<ArrowOutward sx={{ fontSize: '1rem !important' }} />}
                        sx={{ px: { xs: 1.5, sm: 2.1 }, py: 0.9, borderColor: '#9daea1' }}>{signedIn ? 'My workspace' : 'Sign in'}</Button>
                </Stack>
            </Stack>
            <Box component="main">
                <Box sx={{ display: 'grid', alignItems: 'center', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0, 45fr) minmax(0, 55fr)' },
                    gap: { xs: 3.75, lg: 6.5 }, pt: { xs: 5.25, sm: 7, md: 6.5 }, pb: { xs: 4, md: 6 } }}>
                    <Box sx={{ py: { lg: 3 } }}>
                        <Typography component="h1" sx={{ fontFamily: displayFont, fontSize: { xs: 'clamp(2.8rem, 9.6vw, 4.35rem)', md: 'clamp(3.15rem, 5.6vw, 5.55rem)' },
                            maxWidth: 620, fontWeight: 525, lineHeight: 0.99, letterSpacing: '-.056em', textWrap: 'balance' }}>
                            A school portal shaped around <Box component="span" sx={{ color: 'primary.main' }}>your institution.</Box>
                        </Typography>
                        <Typography sx={{ mt: { xs: 2.1, md: 3 }, maxWidth: 465, fontSize: { xs: '1rem', md: '1.11rem' }, lineHeight: 1.75, color: 'text.secondary' }}>
                            Bring people, records and daily workflows into one workspace you can configure for your school or university.
                        </Typography>
                        <Button component={Link} href={destination} variant="contained" endIcon={<ArrowForward />}
                            sx={{ mt: { xs: 2.75, md: 3.75 }, minHeight: 51, px: 2.6, bgcolor: 'primary.dark' }}>
                            {signedIn ? 'Open your workspace' : 'Sign in to your portal'}
                        </Button>
                    </Box>
                    <Box sx={{ position: 'relative', overflow: 'hidden', isolation: 'isolate', borderRadius: { xs: '18px', md: '24px' },
                        bgcolor: '#dfd7c6', aspectRatio: { xs: '1.45', sm: '1.65', md: '1.26' } }}>
                        <Image src="/images/campus-courtyard.webp" alt="Students crossing the courtyard of a contemporary learning campus"
                            fill priority sizes="(min-width: 1440px) 720px, (min-width: 900px) 52vw, 95vw" style={{ objectFit: 'cover', objectPosition: '54% 54%' }} />
                    </Box>
                </Box>
                <Box component="section" id="capabilities" aria-labelledby="capabilities-title" sx={{ pb: { xs: 5, md: 7 }, scrollMarginTop: 24 }}>
                    <Typography id="capabilities-title" component="h2" sx={{ fontFamily: displayFont, fontWeight: 550, fontSize: { xs: '1.85rem', md: '2.35rem' },
                        letterSpacing: '-.04em', mb: 2.25 }}>What you can manage</Typography>
                    <Box sx={{ bgcolor: 'divider', overflow: 'hidden', display: 'grid', gap: '1px', border: '1px solid', borderColor: 'divider',
                        borderRadius: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(3,minmax(0,1fr))' } }}>
                        {capabilities.map(({ icon: Icon, title, detail }) =>
                            <Box key={title} sx={{ bgcolor: '#fafaf5', p: { xs: 2.5, lg: 3.5 }, display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: 1.6, alignContent: 'start' }}>
                                <Box sx={{ display: 'grid', placeItems: 'center', width: 42, height: 42, bgcolor: 'primary.light', color: 'primary.dark', borderRadius: '12px' }}><Icon fontSize="small" /></Box>
                                <Box>
                                    <Typography component="h3" fontWeight={800}>{title}</Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.65, lineHeight: 1.65 }}>{detail}</Typography>
                                </Box>
                            </Box>
                        )}
                    </Box>
                </Box>
            </Box>
        </Container>
    </Box>;
}
