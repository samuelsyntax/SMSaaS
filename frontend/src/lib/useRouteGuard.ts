'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/lib/store';
import { Role } from '@/types';
import { portalRouteEnabled, usePortal } from './portal';

// Define role permissions for each route
const routePermissions: Record<string, Role[]> = {
    '/dashboard': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    '/schools': ['SUPER_ADMIN'],
    '/students': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    '/teachers': ['SUPER_ADMIN', 'SCHOOL_ADMIN'],
    '/classes': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    '/subjects': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    '/course-registration': ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT'],
    '/attendance': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    '/exams': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    '/grades': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    '/payments': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'STUDENT', 'PARENT'],
    '/reports': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'],
    '/profile': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    '/portal-settings': ['SCHOOL_ADMIN'],
    '/settings': ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
};

export function roleCanAccessRoute(path: string, role: Role) {
    const allowed = routePermissions[path];
    return !allowed || allowed.includes(role);
}

export function useRouteGuard() {
    const router = useRouter();
    const pathname = usePathname();
    const { user, isHydrated } = useAuthStore();
    const { configuration, isLoading } = usePortal();
    const canAccess = !!user && roleCanAccessRoute(pathname, user.role) && portalRouteEnabled(pathname, configuration);

    useEffect(() => {
        if (!isHydrated || !user || isLoading) return;

        if (!canAccess) {
            router.replace('/dashboard');
        }
    }, [canAccess, user, isHydrated, isLoading, router]);

    return canAccess;
}
