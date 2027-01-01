'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardActionArea, CardContent, LinearProgress, Skeleton, Stack, Typography } from '@mui/material';
import { ApartmentOutlined, ArrowForward, ArticleOutlined, AutoStoriesOutlined, CalendarTodayOutlined, EventAvailableOutlined, GroupsOutlined,
    PlaylistAddCheckOutlined, ReceiptLongOutlined, SchoolOutlined, TuneOutlined } from '@mui/icons-material';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { DashboardStats } from '@/types';
import { portalLabel, portalRouteEnabled, usePortal } from '@/lib/portal';
import { portalBanner } from '@/components/providers/PortalTheme';
import { displayFont } from '@/components/providers/ThemeProvider';

const cardColumns = { xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))' };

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
        ? []
        : learner
            ? [{ label: 'Exams', href: '/exams', icon: AutoStoriesOutlined, detail: 'See scheduled assessments.' },
                { label: 'Grades', href: '/grades', icon: SchoolOutlined, detail: 'View published results.' },
                { label: 'Fees & payments', href: '/payments', icon: ReceiptLongOutlined, detail: 'Review invoices and balances.' }]
            : teacher
                ? [{ label: 'Take attendance', href: '/attendance', icon: EventAvailableOutlined, detail: 'Open a roster and record attendance.' },
                    { label: 'Enter grades', href: '/grades', icon: AutoStoriesOutlined, detail: 'Record marks and publish results.' }]
                : [{ label: `Manage ${configuration.labels.students.toLowerCase()}`, href: '/students', icon: GroupsOutlined, detail: 'Create accounts and manage enrollment.' },
                    { label: `Manage ${configuration.labels.classes.toLowerCase()}`, href: '/classes', icon: SchoolOutlined, detail: 'Organize groups and assign staff.' },
                    { label: 'Take attendance', href: '/attendance', icon: EventAvailableOutlined, detail: 'Open a roster and record attendance.' },
                    { label: 'Customize your portal', href: '/portal-settings', icon: TuneOutlined, detail: 'Edit the design, modules and sections.' }];
    const stats = [
        { key: 'students', label: `Total ${configuration.labels.students}`, value: data?.students, icon: GroupsOutlined, bg: '#e8f1e9' },
        { key: 'teachers', label: `Total ${configuration.labels.teachers}`, value: data?.teachers, icon: SchoolOutlined, bg: '#f8eddd' },
        { key: 'classes', label: `Total ${configuration.labels.classes}`, value: data?.classes, icon: AutoStoriesOutlined, bg: '#e9eff8' },
        ...(!teacher && configuration.features.payments ? [{ key: 'invoices', label: 'Pending Invoices', value: data?.pendingInvoices, icon: ReceiptLongOutlined, bg: '#f7eee0' }] : []),
    ];
    const today = data?.todayAttendance;
    const date = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date());
    const tasks = [
        ...(configuration.features.courseRegistration && !platform && user?.role !== 'PARENT'
            ? [{ label: 'Course registration', href: '/course-registration', icon: PlaylistAddCheckOutlined,
                detail: learner ? 'Select courses and track your approval.' : 'Manage or review course submissions.' }]
            : []),
        ...actions,
    ].filter(({ href }) => portalRouteEnabled(href, configuration));
    const quickAccess = tasks.length > 0 && <Stack component="section" spacing={1.5}>
        <Typography component="h2" variant="h6" fontWeight={800}>Quick access</Typography>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { ...cardColumns, xl: 'repeat(3,minmax(0,1fr))' } }}>
            {tasks.map(({ label, href, icon: Icon, detail }) => <Card key={href} sx={{ borderRadius: 2 }}>
                <CardActionArea component={Link} href={href} sx={{ height: '100%', display: 'grid', alignContent: 'center', p: 2,
                    gridTemplateColumns: 'auto minmax(0,1fr) auto', gap: 1.4, textAlign: 'left', minHeight: 86 }}>
                    <Box sx={{ display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: '11px', bgcolor: 'primary.light', color: 'primary.dark' }}>
                        <Icon fontSize="small" />
                    </Box>
                    <Box>
                        <Typography fontSize="0.91rem" fontWeight={800}>{learner ? portalLabel(href, label, configuration) : label}</Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>{detail}</Typography>
                    </Box>
                    <ArrowForward aria-hidden color="action" sx={{ fontSize: 17 }} />
                </CardActionArea>
            </Card>)}
        </Box>
    </Stack>;

    return (
        <Stack spacing={{ xs: 2.5, md: 3 }} sx={{ maxWidth: 1440, mx: 'auto' }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
                <Typography component="h1" variant="h4">Dashboard</Typography>
                <Stack direction="row" gap={0.9} alignItems="center" color="text.secondary">
                    <CalendarTodayOutlined sx={{ fontSize: 16 }} />
                    <Typography variant="body2" fontWeight={700}>{date}</Typography>
                </Stack>
            </Stack>
            <Box sx={{ borderRadius: '18px', p: { xs: 2.75, sm: 3.75 }, bgcolor: 'primary.dark', color: '#f6f7ee',
                backgroundImage: portalBanner(configuration.appearance.banner) }}>
                <Typography component="h2" sx={{ fontFamily: displayFont, fontWeight: 520, fontSize: { xs: '2rem', sm: '2.9rem' }, lineHeight: 1.04, letterSpacing: '-.04em', overflowWrap: 'anywhere' }}>
                    Welcome back, {user?.firstName}
                </Typography>
                {(platform || configuration.welcomeMessage) &&
                    <Typography sx={{ mt: 1.35, maxWidth: '64ch', color: '#eff2ec', overflowWrap: 'anywhere' }}>
                        {platform ? 'Create an institution portal and set up its first academic year.' : configuration.welcomeMessage}
                    </Typography>}
                {platform && <Button component={Link} href="/schools" variant="contained" startIcon={<ApartmentOutlined />} endIcon={<ArrowForward />}
                    sx={{ mt: 2.5, bgcolor: '#edf2d7', color: '#17392e', '&:hover': { bgcolor: '#dce8b6' } }}>Manage schools</Button>}
            </Box>
            {isError && <Alert severity="error" action={<Button color="inherit" onClick={() => refetch()}>Retry</Button>}>Dashboard statistics could not be loaded.</Alert>}
            {configuration.appearance.homeLayout === 'tasks' && quickAccess}
            {!learner && !isError && <Stack component="section" spacing={1.5}>
                <Typography component="h2" variant="h6" fontWeight={800}>Overview</Typography>
                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', lg: `repeat(${stats.length},minmax(0,1fr))` } }}>
                    {stats.map(({ key, label, value, icon: Icon, bg }) => <Card key={key} sx={{ borderRadius: 2 }}>
                        <CardContent sx={{ p: { xs: 1.6, md: 2.1 }, '&:last-child': { pb: { xs: 1.6, md: 2.1 } } }}>
                            <Box sx={{ display: 'grid', placeItems: 'center', width: 35, height: 35, bgcolor: bg, color: 'primary.dark', borderRadius: '9px' }}><Icon sx={{ fontSize: 18 }} /></Box>
                            {isLoading ? <Skeleton width={54} height={44} /> :
                                <Typography variant="h4" sx={{ mt: 0.75, fontVariantNumeric: 'tabular-nums' }}>{value?.toLocaleString() ?? '—'}</Typography>}
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35, overflowWrap: 'anywhere' }}>{label}</Typography>
                        </CardContent>
                    </Card>)}
                </Box>
            </Stack>}
            {configuration.appearance.homeLayout === 'overview' && quickAccess}
            {!!configuration.sections.length && <Stack component="section" spacing={1.5}>
                <Typography component="h2" variant="h6" fontWeight={800}>Custom sections</Typography>
                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: cardColumns }}>
                    {configuration.sections.map(({ key, title, tasks: sectionTasks }) => <Card key={key} sx={{ borderRadius: 2 }}>
                        <CardActionArea component={Link} href={`/workspace/${key}`} sx={{ p: 1.75, display: 'grid', gap: 1.25,
                            gridTemplateColumns: 'auto minmax(0,1fr) auto', textAlign: 'left' }}>
                            <ArticleOutlined color="primary" fontSize="small" />
                            <Box>
                                <Typography fontWeight={750} variant="body2">{title}</Typography>
                                {!!sectionTasks.length && <Typography color="text.secondary" variant="caption">{sectionTasks.length} checklist {sectionTasks.length === 1 ? 'item' : 'items'}</Typography>}
                            </Box>
                            <ArrowForward color="action" sx={{ fontSize: 17 }} />
                        </CardActionArea>
                    </Card>)}
                </Box>
            </Stack>}
            {!platform && !learner && !isError && configuration.features.attendance && <Card component="section" sx={{ borderRadius: 2 }}><CardContent sx={{ p: 2.5 }}>
                <Typography component="h2" variant="h6" fontWeight={800}>Today’s attendance</Typography>
                {isLoading ? <Skeleton height={80} /> : today?.total ? <>
                    <Typography variant="h4" sx={{ mt: 2 }}>{today.percentage}%</Typography>
                    <LinearProgress aria-label="Attendance marked present" variant="determinate" value={today.percentage} sx={{ height: 7, borderRadius: 4, mt: 1.5 }} />
                    <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>{today.present} of {today.total} records marked present</Typography>
                </> : <Typography color="text.secondary" sx={{ mt: 1 }}>No attendance recorded today.</Typography>}
            </CardContent></Card>}
        </Stack>
    );
}
