'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useAuthStore } from './store';

export interface PortalField {
    key: string;
    label: string;
    type: 'text' | 'number' | 'checkbox';
    required: boolean;
}

export interface PortalSection {
    key: string;
    title: string;
    description: string;
    audience: 'everyone' | 'students' | 'guardians' | 'staff' | 'admins';
    relatedModule: 'none' | keyof PortalConfiguration['features'];
    tasks: { key: string; title: string }[];
}

export interface PortalConfiguration {
    title: string;
    welcomeMessage: string;
    theme: 'forest' | 'ocean' | 'plum' | 'slate' | 'terracotta';
    appearance: { accent: string; monogram: string; navigation: 'sidebar' | 'top'; homeLayout: 'overview' | 'tasks'; banner: 'plain' | 'gradient' | 'pattern' };
    labels: { students: string; teachers: string; classes: string; subjects: string; exams: string; grades: string; payments: string };
    features: { attendance: boolean; grades: boolean; payments: boolean; courseRegistration: boolean };
    studentFields: PortalField[];
    sections: PortalSection[];
}

export interface PortalState {
    version: number;
    configuration: PortalConfiguration;
}

export interface PortalProposal {
    baseVersion: number;
    summary: string;
    configuration: PortalConfiguration;
    source: 'groq' | 'openai' | 'local' | 'manual';
    notice?: string;
}

const defaults: PortalConfiguration = {
    title: '', welcomeMessage: '', theme: 'forest',
    appearance: { accent: '', monogram: '', navigation: 'sidebar', homeLayout: 'overview', banner: 'pattern' },
    labels: { students: 'Students', teachers: 'Teachers', classes: 'Classes', subjects: 'Subjects', exams: 'Exams', grades: 'Grades', payments: 'Fees & Payments' },
    features: { attendance: true, grades: true, payments: true, courseRegistration: false },
    studentFields: [],
    sections: [],
};

export function usePortal() {
    const schoolId = useAuthStore((state) => state.user?.schoolId);
    const query = useQuery<PortalState>({
        queryKey: ['portal-configuration', schoolId],
        queryFn: async () => (await api.getPortalConfiguration()).data,
        enabled: !!schoolId,
        staleTime: 30_000,
    });
    return { ...query, configuration: query.data?.configuration ?? defaults, version: query.data?.version ?? 0 };
}

type ConfiguredFeature = keyof PortalConfiguration['features'];
const featuresByRoute: Partial<Record<string, ConfiguredFeature>> = {
    '/attendance': 'attendance', '/grades': 'grades', '/payments': 'payments', '/course-registration': 'courseRegistration',
};

export function portalRouteEnabled(path: string, configuration: PortalConfiguration) {
    const feature = featuresByRoute[path];
    return !feature || configuration.features[feature];
}

export function portalLabel(path: string, fallback: string, configuration: PortalConfiguration) {
    const key = path.slice(1) as keyof PortalConfiguration['labels'];
    return configuration.labels[key] ?? fallback;
}
