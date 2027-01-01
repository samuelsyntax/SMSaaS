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
    Logout as LogoutIcon,
    ChevronLeft as ChevronLeftIcon,
} from '@mui/icons-material';
import { useAuthStore } from '@/lib/store';
import { portalLabel, portalRouteEnabled, usePortal } from '@/lib/portal';
import { Role } from '@/types';

const drawerWidth = 244;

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

    const filteredNavItems = navItems.filter(
        (item) => user && item.roles.includes(user.role) && portalRouteEnabled(item.path, configuration)
    ).concat(configuration.sections.map(({ key, title }): NavItem => ({
        title, path: `/workspace/${key}`, icon: <PortalSectionIcon />, roles: ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    })));

    const drawer = (
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Toolbar sx={{ justifyContent: 'space-between', minHeight: { sm: 76 } }}>
                <Box component={Link} href="/dashboard" sx={{ display: 'flex', gap: 1.25, alignItems: 'center', color: 'inherit', textDecoration: 'none' }}>
                    <Avatar variant="rounded" sx={{ width: 34, height: 34, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.72rem', fontWeight: 800 }}>
                        {monogram || <SchoolIcon fontSize="small" />}
                    </Avatar>
                    <Typography variant="h6" noWrap component="span" sx={{ fontWeight: 800 }}>{monogram ? 'Workspace' : 'SMSaaS'}</Typography>
                </Box>
                {isMobile && (
                    <IconButton aria-label="Close navigation" onClick={handleDrawerToggle}>
                        <ChevronLeftIcon />
                    </IconButton>
                )}
            </Toolbar>
            <Divider />
            <List sx={{ flex: 1, px: 1.5, py: 2 }}>
                {filteredNavItems.map((item) => (
                    <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
                        <ListItemButton
                            component={Link}
                            href={item.path}
                            aria-current={pathname === item.path ? 'page' : undefined}
                            selected={pathname === item.path}
                            onClick={() => {
                                if (isMobile) setMobileOpen(false);
                            }}
                            sx={{
                                borderRadius: 2,
                                '&.Mui-selected': {
                                    backgroundColor: 'primary.light',
                                    color: 'primary.dark',
                                    '& .MuiListItemIcon-root': { color: 'primary.main' },
                                    '&:hover': { backgroundColor: 'primary.light' },
                                },
                            }}
                        >
                            <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
                            <ListItemText primary={portalLabel(item.path, item.title, configuration)} />
                        </ListItemButton>
                    </ListItem>
                ))}
            </List>
            <Divider />
            <List sx={{ px: 1.5, pb: 2 }}>
                {user?.role === 'SCHOOL_ADMIN' && <ListItem disablePadding>
                    <ListItemButton component={Link} href="/portal-settings" selected={pathname === '/portal-settings'}
                        onClick={() => setMobileOpen(false)} sx={{ borderRadius: 2 }}>
                        <ListItemIcon sx={{ minWidth: 40 }}><SettingsIcon /></ListItemIcon>
                        <ListItemText primary="Portal settings" />
                    </ListItemButton>
                </ListItem>}
                <ListItem disablePadding>
                    <ListItemButton
                        component={Link}
                        href="/profile"
                        onClick={() => setMobileOpen(false)}
                        sx={{ borderRadius: 2 }}
                    >
                        <ListItemIcon sx={{ minWidth: 40 }}>
                            <SettingsIcon />
                        </ListItemIcon>
                        <ListItemText primary="My account" />
                    </ListItemButton>
                </ListItem>
            </List>
        </Box>
    );

    return (
        <Box sx={{ display: 'flex' }}>
            <AppBar
                position="fixed"
                sx={{
                    width: { md: `calc(100% - ${sidebarWidth}px)` },
                    ml: { md: `${sidebarWidth}px` },
                    bgcolor: 'background.paper',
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
                    <Typography noWrap variant="body2" fontWeight={650} sx={{ minWidth: 0 }}>{workspaceName}</Typography>
                    <Box sx={{ flexGrow: 1 }} />
                    <Tooltip title="Account">
                        <IconButton aria-label="Account" aria-haspopup="menu" aria-expanded={Boolean(anchorEl)} onClick={handleMenuOpen} sx={{ p: 0 }}>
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
                    {[...filteredNavItems, ...(user?.role === 'SCHOOL_ADMIN' ?
                        [{ title: 'Portal settings', path: '/portal-settings', icon: <SettingsIcon /> }] : [])].map((item) => (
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
                component="nav"
                aria-label="Workspace navigation"
                sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
            >
                {/* Mobile drawer */}
                <Drawer
                    variant="temporary"
                    open={mobileOpen}
                    onClose={handleDrawerToggle}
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
