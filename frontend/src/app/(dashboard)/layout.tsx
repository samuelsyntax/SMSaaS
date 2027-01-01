'use client';

import { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { DashboardLayout } from '@/components/layout';
import { useAuthStore } from '@/lib/store';
import { useRouteGuard } from '@/lib/useRouteGuard';
import { PortalTheme } from '@/components/providers/PortalTheme';

export default function DashboardRootLayout({ children }: { children: ReactNode }) {
    const router = useRouter();
    const { isAuthenticated, user, isHydrated } = useAuthStore();
    const canAccess = useRouteGuard();

    useEffect(() => {
        if (isHydrated && !isAuthenticated) {
            router.replace('/login');
        }
    }, [isAuthenticated, router, isHydrated]);

    if (!isHydrated || !isAuthenticated || !user || !canAccess) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '100vh',
                }}
            >
                <CircularProgress />
            </Box>
        );
    }

    return (
        <PortalTheme><DashboardLayout>{children}</DashboardLayout></PortalTheme>
    );
}

