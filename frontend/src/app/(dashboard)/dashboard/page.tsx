'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, Grid, LinearProgress, Skeleton, Stack, Typography } from '@mui/material';
import { ApartmentOutlined, ArrowForward, AutoStoriesOutlined, EventAvailableOutlined, GroupsOutlined, ReceiptLongOutlined, SchoolOutlined } from '@mui/icons-material';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { DashboardStats } from '@/types';
import { portalLabel, portalRouteEnabled, usePortal } from '@/lib/portal';

export default function DashboardPage() {
    const user = useAuthStore((state) => state.user);
    const { configuration } = usePortal();
    const platform = user?.role === 'SUPER_ADMIN';
    const learner = user?.role === 'STUDENT' || user?.role === 'PARENT';
    const teacher = user?.role === 'TEACHER';
    const { data, isLoading, isError, refetch } = useQuery<DashboardStats>({
        queryKey: ['dashboard-stats', user?.id],
        queryFn: async () => (await api.getDashboardStats()).data,
        enabled: !learner && !!user,
    });
    const actions = platform
        ? [{ label: 'Manage schools', href: '/schools', icon: ApartmentOutlined }]
        : learner
            ? [{ label: 'Exams', href: '/exams', icon: AutoStoriesOutlined }, { label: 'Grades', href: '/grades', icon: SchoolOutlined }, { label: 'Fees & payments', href: '/payments', icon: ReceiptLongOutlined }]
            : teacher
                ? [{ label: 'Take attendance', href: '/attendance', icon: EventAvailableOutlined }, { label: 'Enter grades', href: '/grades', icon: AutoStoriesOutlined }]
                : [{ label: 'Add students', href: '/students', icon: GroupsOutlined }, { label: 'Manage classes', href: '/classes', icon: SchoolOutlined }, { label: 'Take attendance', href: '/attendance', icon: EventAvailableOutlined }];
    const stats = [
        { label: 'Total Students', value: data?.students, icon: GroupsOutlined, bg: '#e8f1e9' },
        { label: 'Total Teachers', value: data?.teachers, icon: SchoolOutlined, bg: '#f8eddd' },
        { label: 'Total Classes', value: data?.classes, icon: AutoStoriesOutlined, bg: '#e9eff8' },
        ...(!teacher && configuration.features.payments ? [{ label: 'Pending Invoices', value: data?.pendingInvoices, icon: ReceiptLongOutlined, bg: '#f7eee0' }] : []),
    ];
    const today = data?.todayAttendance;
    const date = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date());

    return (
        <Stack spacing={3.5}>
            <Box>
                <Typography component="h1" variant="h4">Dashboard</Typography>
                <Typography color="text.secondary" sx={{ mt: 0.75 }}>{date}</Typography>
            </Box>
            <Box sx={{ borderRadius: 4, p: { xs: 3, sm: 4 }, bgcolor: 'primary.dark', color: '#f6f7ee', backgroundImage: 'repeating-radial-gradient(circle at 108% 90%, #b7d6b328 0px, #b7d6b328 1px, transparent 2px, transparent 29px)' }}>
                <Typography component="h2" sx={{ fontFamily: 'Georgia, serif', fontSize: { xs: '2rem', sm: '3rem' }, lineHeight: 1.05, letterSpacing: '-0.04em' }}>
                    Welcome back, {user?.firstName}
                </Typography>
                {platform && <Typography sx={{ mt: 1.5, color: '#cadaee' }}>Create an institution portal and set up its first academic year.</Typography>}
                {!platform && configuration.welcomeMessage && <Typography sx={{ mt: 1.5, color: '#eff2ec' }}>{configuration.welcomeMessage}</Typography>}
                {platform && <Button component={Link} href="/schools" variant="contained" endIcon={<ArrowForward />}
                    sx={{ mt: 2.5, bgcolor: '#d9edaa', color: '#17392e', '&:hover': { bgcolor: '#c7e28f' } }}>Manage schools</Button>}
            </Box>
            {isError && <Alert severity="error" action={<Button color="inherit" onClick={() => refetch()}>Retry</Button>}>Dashboard statistics could not be loaded.</Alert>}
            {!learner && !isError && <Grid container spacing={2}>
                {stats.map(({ label, value, icon: Icon, bg }) => (
                    <Grid item key={label} xs={12} sm={6} lg={teacher ? 4 : 3}>
                        <Card sx={{ height: '100%' }}>
                            <CardContent>
                                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                                    <Box>
                                        <Typography variant="body2" color="text.secondary">{label}</Typography>
                                        {isLoading ? <Skeleton width={56} height={44} /> :
                                            <Typography variant="h4" sx={{ mt: 0.5 }}>{value?.toLocaleString() ?? '—'}</Typography>}
                                    </Box>
                                    <Box sx={{ display: 'grid', placeItems: 'center', width: 42, height: 42, flexShrink: 0, bgcolor: bg, color: 'primary.main', borderRadius: 2 }}><Icon fontSize="small" /></Box>
                                </Stack>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>}
            {!platform && <Stack component="section" spacing={1.5}>
                <Typography component="h2" variant="h6">Quick access</Typography>
                <Grid container spacing={2}>
                    {actions.filter(({ href }) => portalRouteEnabled(href, configuration)).map(({ label, href, icon: Icon }) => (
                        <Grid item key={href} xs={12} sm={6} lg={4}>
                            <Button component={Link} href={href} variant="outlined" fullWidth startIcon={<Icon />} endIcon={<ArrowForward />}
                                sx={{ py: 1.7, justifyContent: 'flex-start', bgcolor: 'background.paper', '& .MuiButton-endIcon': { ml: 'auto' } }}>
                                {learner ? portalLabel(href, label, configuration) : label}
                            </Button>
                        </Grid>
                    ))}
                </Grid>
            </Stack>}
            {!learner && !isError && configuration.features.attendance && <Card component="section"><CardContent sx={{ p: 3 }}>
                <Typography component="h2" variant="h6">Today's Attendance</Typography>
                {isLoading ? <Skeleton height={80} /> : today?.total ? <>
                    <Typography variant="h4" sx={{ mt: 2 }}>{today.percentage}%</Typography>
                    <LinearProgress variant="determinate" value={today.percentage} sx={{ height: 8, borderRadius: 4, mt: 1.5 }} />
                    <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>{today.present} of {today.total} records marked present</Typography>
                </> : <Typography color="text.secondary" sx={{ mt: 1 }}>No attendance recorded today.</Typography>}
            </CardContent></Card>}
        </Stack>
    );
}
