'use client';

import { useState, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
    Box,
    Drawer,
    AppBar,
    Toolbar,
    List,
    Typography,
    Divider,
    IconButton,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    ListSubheader,
    Avatar,
    Menu,
    MenuItem,
    Tooltip,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {
    Menu as MenuIcon,
    Dashboard as DashboardIcon,
    People as PeopleIcon,
    School as SchoolIcon,
    Class as ClassIcon,
    Book as BookIcon,
    PlaylistAddCheck as CourseRegistrationIcon,
    Assignment as AssignmentIcon,
    ArticleOutlined as PortalSectionIcon,
    EventNote as EventNoteIcon,
    Grade as GradeIcon,
    Payment as PaymentIcon,
    Assessment as AssessmentIcon,
    Settings as SettingsIcon,
    PersonOutline as AccountIcon,
    Logout as LogoutIcon,
    ChevronLeft as ChevronLeftIcon,
} from '@mui/icons-material';
import { useAuthStore } from '@/lib/store';
import { portalLabel, portalRouteEnabled, usePortal } from '@/lib/portal';
import { Role } from '@/types';
import { Brand } from './Brand';

const drawerWidth = 236;
const sidebarLinkStyle = {
    px: 1.4, py: 0.55, minHeight: 40, borderRadius: 1.5, color: 'text.secondary',
    '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
    '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.light', color: 'primary.dark' },
    '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: -2 },
};

interface NavItem {
    title: string;
    path: string;
    icon: ReactNode;
    roles: Role[];
}

const navItems: NavItem[] = [
    {
        title: 'Dashboard',
        path: '/dashboard',
        icon: <DashboardIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    },
    {
        title: 'Schools',
        path: '/schools',
        icon: <SchoolIcon />,
        roles: ['SUPER_ADMIN'],
    },
    {
        title: 'Students',
        path: '/students',
        icon: <PeopleIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    },
    {
        title: 'Teachers',
        path: '/teachers',
        icon: <PeopleIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN'],
    },
    {
        title: 'Classes',
        path: '/classes',
        icon: <ClassIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    },
    {
        title: 'Subjects',
        path: '/subjects',
        icon: <BookIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    },
    {
        title: 'Course Registration',
        path: '/course-registration',
        icon: <CourseRegistrationIcon />,
        roles: ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT'],
    },
    {
        title: 'Attendance',
        path: '/attendance',
        icon: <EventNoteIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    },
    {
        title: 'Exams',
        path: '/exams',
        icon: <AssignmentIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    },
    {
        title: 'Grades',
        path: '/grades',
        icon: <GradeIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    },
    {
        title: 'Fees & Payments',
        path: '/payments',
        icon: <PaymentIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'STUDENT', 'PARENT'],
    },
    {
        title: 'Reports',
        path: '/reports',
        icon: <AssessmentIcon />,
        roles: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    },
];

interface DashboardLayoutProps {
    children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const [mobileOpen, setMobileOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

    const router = useRouter();
    const pathname = usePathname();
    const { user, logout } = useAuthStore();
    const { configuration } = usePortal();
    const queryClient = useQueryClient();
    const { data: school } = useQuery({
        queryKey: ['current-school', user?.schoolId],
        queryFn: async () => (await api.getCurrentSchool()).data,
        enabled: !!user?.schoolId && user.role !== 'SUPER_ADMIN',
    });
    const workspaceName = user?.role === 'SUPER_ADMIN' ? 'Platform administration' : configuration.title || school?.name || 'School workspace';
    const { monogram, navigation } = configuration.appearance;
    const topNavigation = navigation === 'top' && !isMobile;
    const sidebarWidth = topNavigation ? 0 : drawerWidth;

    const handleDrawerToggle = () => {
        setMobileOpen(!mobileOpen);
    };

    const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl(event.currentTarget);
    };

    const handleMenuClose = () => {
        setAnchorEl(null);
    };

    const handleLogout = async () => {
        await logout();
        queryClient.clear();
        router.replace('/login');
    };

    const baseItems = navItems.filter(
        (item) => user && item.roles.includes(user.role) && portalRouteEnabled(item.path, configuration)
    );
    const customItems = configuration.sections.map(({ key, title }): NavItem => ({
        title, path: `/workspace/${key}`, icon: <PortalSectionIcon />, roles: ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    }));
    const operations = ['/attendance', '/payments', '/reports'];
    const overview = baseItems.filter(({ path }) => path === '/dashboard' || path === '/schools');
    const groups = [
        { items: overview },
        { title: 'Academics', items: baseItems.filter((item) => !overview.includes(item) && !operations.includes(item.path)) },
        { title: 'Operations', items: baseItems.filter(({ path }) => operations.includes(path)) },
        { title: 'Custom sections', items: customItems },
    ];
    const settings = user?.role === 'SCHOOL_ADMIN' ? [{ title: 'Portal settings', path: '/portal-settings', icon: <SettingsIcon /> }] : [];

    function sidebarItem(item: Pick<NavItem, 'title' | 'path' | 'icon'>) {
        return <ListItem key={item.path} disablePadding sx={{ mb: 0.25 }}>
            <ListItemButton component={Link} href={item.path} aria-current={pathname === item.path ? 'page' : undefined}
                selected={pathname === item.path} onClick={() => setMobileOpen(false)} sx={sidebarLinkStyle}>
                <ListItemIcon sx={{ minWidth: 32, color: 'inherit', '& > svg': { fontSize: 19 } }}>{item.icon}</ListItemIcon>
                <ListItemText primary={portalLabel(item.path, item.title, configuration)}
                    primaryTypographyProps={{ variant: 'body2', fontWeight: 700, sx: { overflowWrap: 'anywhere' } }} />
            </ListItemButton>
        </ListItem>;
    }

    const drawer = (
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Toolbar sx={{ justifyContent: 'space-between', mb: 0.75 }}>
                {monogram ? <Box component={Link} href="/dashboard" sx={{ display: 'flex', gap: 1.25, alignItems: 'center', color: 'inherit', textDecoration: 'none' }}>
                    <Avatar variant="rounded" sx={{ width: 34, height: 34, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.72rem', fontWeight: 800 }}>
                        {monogram}
                    </Avatar>
                    <Typography noWrap component="span" sx={{ fontWeight: 800 }}>Workspace</Typography>
                </Box> : <Brand href="/dashboard" compact />}
                {isMobile && (
                    <IconButton aria-label="Close navigation" onClick={handleDrawerToggle}>
                        <ChevronLeftIcon />
                    </IconButton>
                )}
            </Toolbar>
            <Box sx={{ flex: 1, px: 1.4, pb: 1 }}>
                {groups.filter(({ items }) => items.length > 0).map(({ title, items }) =>
                    <List key={title ?? 'overview'} disablePadding subheader={title &&
                        <ListSubheader disableSticky sx={{ bgcolor: 'transparent', mt: 1.2, px: 1.4, lineHeight: '27px', fontSize: '0.72rem', fontWeight: 800 }}>
                            {title}
                        </ListSubheader>}>{items.map(sidebarItem)}</List>)}
            </Box>
            <List sx={{ mx: 1.4, py: 1.25, borderTop: '1px solid', borderColor: 'divider' }}>
                {settings.map(sidebarItem)}
                {sidebarItem({ title: 'My account', path: '/profile', icon: <AccountIcon /> })}
            </List>
        </Box>
    );

    return (
        <Box sx={{ display: 'flex' }}>
            <Box component="a" href="#workspace-content" sx={{ position: 'fixed', zIndex: (mui) => mui.zIndex.modal + 1, top: 8, left: 8,
                transform: 'translateY(-200%)', bgcolor: 'background.paper', color: 'primary.dark', p: 1.5, borderRadius: 1,
                '&:focus': { transform: 'translateY(0)' } }}>Skip to content</Box>
            <AppBar
                position="fixed"
                sx={{
                    width: { md: `calc(100% - ${sidebarWidth}px)` },
                    ml: { md: `${sidebarWidth}px` },
                    bgcolor: 'background.default',
                    color: 'text.primary',
                    boxShadow: 'none',
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Toolbar>
                    <IconButton
                        color="inherit"
                        aria-label="open drawer"
                        edge="start"
                        onClick={handleDrawerToggle}
                        sx={{ mr: 2, display: { md: 'none' } }}
                    >
                        <MenuIcon />
                    </IconButton>
                    {topNavigation && monogram && <Avatar variant="rounded" sx={{ mr: 1.5, width: 32, height: 32, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.72rem', fontWeight: 800 }}>{monogram}</Avatar>}
                    <Typography noWrap variant="body2" fontWeight={800} sx={{ minWidth: 0 }}>{workspaceName}</Typography>
                    <Box sx={{ flexGrow: 1 }} />
                    <Tooltip title="Account">
                        <IconButton aria-label="Account" aria-haspopup="menu" aria-expanded={Boolean(anchorEl)} onClick={handleMenuOpen}
                            sx={{ p: 0.5, minWidth: 44, minHeight: 44 }}>
                            <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
                                {user?.firstName?.[0]}
                                {user?.lastName?.[0]}
                            </Avatar>
                        </IconButton>
                    </Tooltip>
                    <Menu
                        anchorEl={anchorEl}
                        open={Boolean(anchorEl)}
                        onClose={handleMenuClose}
                        onClick={handleMenuClose}
                        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                    >
                        <MenuItem disabled>
                            <Typography variant="body2" color="text.secondary">
                                {user?.email}
                            </Typography>
                        </MenuItem>
                        <Divider />
                        <MenuItem onClick={() => router.push('/profile')}>Profile</MenuItem>
                        <MenuItem onClick={handleLogout}>
                            <LogoutIcon sx={{ mr: 1 }} fontSize="small" />
                            Logout
                        </MenuItem>
                    </Menu>
                </Toolbar>
                {topNavigation && <Box component="nav" aria-label="Workspace navigation"
                    sx={{ display: 'flex', gap: 0.5, px: 2.5, overflowX: 'auto', minHeight: 44 }}>
                    {[...baseItems, ...customItems, ...settings].map((item) => (
                        <ListItemButton key={item.path} component={Link} href={item.path} selected={pathname === item.path}
                            aria-current={pathname === item.path ? 'page' : undefined}
                            sx={{ flex: '0 0 auto', whiteSpace: 'nowrap', py: 0.5, borderRadius: '10px 10px 0 0',
                                '&.Mui-selected': { bgcolor: 'primary.light', color: 'primary.dark' } }}>
                            <ListItemText primary={portalLabel(item.path, item.title, configuration)} primaryTypographyProps={{ variant: 'body2', fontWeight: 650 }} />
                        </ListItemButton>
                    ))}
                </Box>}
            </AppBar>
            {!topNavigation && <Box
                sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
            >
                {/* Mobile drawer */}
                <Drawer
                    variant="temporary"
                    open={mobileOpen}
                    onClose={handleDrawerToggle}
                    PaperProps={{ component: 'nav', 'aria-label': 'Workspace navigation' }}
                    ModalProps={{ keepMounted: true }}
                    sx={{
                        display: { xs: 'block', md: 'none' },
                        '& .MuiDrawer-paper': {
                            boxSizing: 'border-box',
                            width: drawerWidth,
                            borderRight: '1px solid',
                            borderColor: 'divider',
                        },
                    }}
                >
                    {drawer}
                </Drawer>
                {/* Desktop drawer */}
                <Drawer
                    variant="permanent"
                    PaperProps={{ component: 'nav', 'aria-label': 'Workspace navigation' }}
                    sx={{
                        display: { xs: 'none', md: 'block' },
                        '& .MuiDrawer-paper': {
                            boxSizing: 'border-box',
                            width: drawerWidth,
                            borderRight: '1px solid',
                            borderColor: 'divider',
                        },
                    }}
                    open
                >
                    {drawer}
                </Drawer>
            </Box>}
            <Box
                component="main"
                id="workspace-content"
                tabIndex={-1}
                sx={{
                    flexGrow: 1,
                    p: { xs: 2, sm: 3, lg: 4 },
                    minWidth: 0,
                    width: { md: `calc(100% - ${sidebarWidth}px)` },
                    minHeight: '100vh',
                    bgcolor: 'background.default',
                }}
            >
                <Toolbar />
                {topNavigation && <Box sx={{ height: 44 }} />}
                {children}
            </Box>
        </Box>
    );
}
