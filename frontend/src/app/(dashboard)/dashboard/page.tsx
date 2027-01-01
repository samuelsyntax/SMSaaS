'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, LinearProgress, Skeleton, Stack, Typography } from '@mui/material';
import { ApartmentOutlined, ArrowForward, AutoStoriesOutlined, EventAvailableOutlined, GroupsOutlined, PlaylistAddCheckOutlined, ReceiptLongOutlined, SchoolOutlined } from '@mui/icons-material';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { DashboardStats } from '@/types';
import { portalLabel, portalRouteEnabled, usePortal } from '@/lib/portal';
import { portalBanner } from '@/components/providers/PortalTheme';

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
                : [{ label: `Add ${configuration.labels.students.toLowerCase()}`, href: '/students', icon: GroupsOutlined },
                    { label: `Manage ${configuration.labels.classes.toLowerCase()}`, href: '/classes', icon: SchoolOutlined },
                    { label: 'Take attendance', href: '/attendance', icon: EventAvailableOutlined }];
    const stats = [
        { key: 'students', label: `Total ${configuration.labels.students}`, value: data?.students, icon: GroupsOutlined, bg: '#e8f1e9' },
        { key: 'teachers', label: `Total ${configuration.labels.teachers}`, value: data?.teachers, icon: SchoolOutlined, bg: '#f8eddd' },
        { key: 'classes', label: `Total ${configuration.labels.classes}`, value: data?.classes, icon: AutoStoriesOutlined, bg: '#e9eff8' },
        ...(!teacher && configuration.features.payments ? [{ key: 'invoices', label: 'Pending Invoices', value: data?.pendingInvoices, icon: ReceiptLongOutlined, bg: '#f7eee0' }] : []),
    ];
    const today = data?.todayAttendance;
    const date = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date());
    const tasks = [
        ...(configuration.features.courseRegistration && !platform && user?.role !== 'PARENT'
            ? [{ label: 'Course registration', href: '/course-registration', icon: PlaylistAddCheckOutlined }]
            : []),
        ...actions,
    ].filter(({ href }) => portalRouteEnabled(href, configuration));
    const quickAccess = !platform && <Stack component="section" spacing={1.5}>
        <Typography component="h2" variant="h6">Quick access</Typography>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))', lg: 'repeat(3,minmax(0,1fr))' } }}>
            {tasks.map(({ label, href, icon: Icon }) => (
                <Button key={href} component={Link} href={href} variant="outlined" fullWidth startIcon={<Icon />} endIcon={<ArrowForward />}
                    sx={{ py: 1.7, textAlign: 'left', justifyContent: 'flex-start', bgcolor: 'background.paper', '& .MuiButton-endIcon': { ml: 'auto' } }}>
                    {learner ? portalLabel(href, label, configuration) : label}
                </Button>
            ))}
        </Box>
    </Stack>;

    return (
        <Stack spacing={3.5}>
            <Box>
                <Typography component="h1" variant="h4">Dashboard</Typography>
                <Typography color="text.secondary" sx={{ mt: 0.75 }}>{date}</Typography>
            </Box>
            <Box sx={{ borderRadius: 4, p: { xs: 3, sm: 4 }, bgcolor: 'primary.dark', color: '#f6f7ee', backgroundImage: portalBanner(configuration.appearance.banner) }}>
                <Typography component="h2" sx={{ fontFamily: 'Georgia, serif', fontSize: { xs: '2rem', sm: '3rem' }, lineHeight: 1.05, letterSpacing: '-0.04em' }}>
                    Welcome back, {user?.firstName}
                </Typography>
                {platform && <Typography sx={{ mt: 1.5, color: '#cadaee' }}>Create an institution portal and set up its first academic year.</Typography>}
                {!platform && configuration.welcomeMessage && <Typography sx={{ mt: 1.5, color: '#eff2ec' }}>{configuration.welcomeMessage}</Typography>}
                {platform && <Button component={Link} href="/schools" variant="contained" endIcon={<ArrowForward />}
                    sx={{ mt: 2.5, bgcolor: '#d9edaa', color: '#17392e', '&:hover': { bgcolor: '#c7e28f' } }}>Manage schools</Button>}
            </Box>
            {isError && <Alert severity="error" action={<Button color="inherit" onClick={() => refetch()}>Retry</Button>}>Dashboard statistics could not be loaded.</Alert>}
            {configuration.appearance.homeLayout === 'tasks' && quickAccess}
            {!learner && !isError && <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: {
                xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))', lg: `repeat(${stats.length},minmax(0,1fr))`,
            } }}>
                {stats.map(({ key, label, value, icon: Icon, bg }) => (
                        <Card key={key} sx={{ height: '100%' }}>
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
                ))}
            </Box>}
            {configuration.appearance.homeLayout === 'overview' && quickAccess}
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
