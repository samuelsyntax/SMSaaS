import apiClient from './api';
import { PaginatedResult } from '@/types';

export interface Department { id: string; code: string; name: string }
export interface Term { id: string; name: string; registrationOpen: boolean; academicYear: { name: string; isCurrent: boolean } }
export interface Policy { registrationRequiresPayment: boolean; registrationMaxCredits: number }
export interface Catalog { terms: Term[]; departments: Department[]; policy: Policy }
export interface Offering { id: string; credits: number; subject: { code: string; name: string } }
export type RegistrationStatus = 'SUBMITTED' | 'RETURNED' | 'APPROVED';
export interface Registration {
    id: string;
    version: number;
    status: RegistrationStatus;
    comment: string | null;
    reviewedAt: string | null;
    courses: { offeringId: string; offering: Offering }[];
}
export interface QueueItem extends Registration {
    department: Department;
    term: Term;
    student: { studentId: string; user: { firstName: string; lastName: string } };
}
export interface StudentRegistration {
    student: { studentId: string; department: Department | null; user: { firstName: string; lastName: string } };
    terms: Term[];
    term: Term | null;
    policy: Policy;
    offerings: Offering[];
    registration: (Registration & { department: Department }) | null;
    billing: { eligible: boolean; reason: string | null } | null;
    enrolled: boolean;
}

export const registrationKeys = {
    all: ['course-registration'] as const,
    catalog: (userId: string | undefined) => ['course-registration', 'catalog', userId] as const,
};

const path = '/course-registration';
export const registrations = {
    catalog: async () => (await apiClient.get<Catalog>(`${path}/catalog`)).data,
    mine: async (termId: string) => (await apiClient.get<StudentRegistration>(`${path}/mine`, { params: { termId: termId || undefined } })).data,
    submit: (data: { termId: string; offeringIds: string[]; version: number }) => apiClient.post(`${path}/mine`, data),
    department: (data: { name: string; code: string }) => apiClient.post(`${path}/departments`, data),
    assignStudent: (id: string, studentId: string) => apiClient.post(`${path}/departments/${id}/students`, { studentId }),
    assignReviewer: (id: string, userId: string) => apiClient.post(`${path}/departments/${id}/reviewers`, { userId }),
    removeReviewer: (id: string, userId: string) => apiClient.delete(`${path}/departments/${id}/reviewers/${userId}`),
    reviewers: async (id: string) => (await apiClient.get<{ user: { id: string; firstName: string; lastName: string } }[]>(`${path}/departments/${id}/reviewers`)).data,
    offerings: async (departmentId: string, termId: string) => (await apiClient.get<Offering[]>(`${path}/offerings/${departmentId}/${termId}`)).data,
    addOffering: (data: { departmentId: string; subjectId: string; termId: string }) => apiClient.post(`${path}/offerings`, data),
    window: (id: string, open: boolean) => apiClient.patch(`${path}/terms/${id}/window`, { open }),
    policy: (maxCredits: number, requiresPayment: boolean) => apiClient.patch(`${path}/policy`, { maxCredits, requiresPayment }),
    queue: async (params: { page: number; termId?: string; departmentId?: string; status: RegistrationStatus }) =>
        (await apiClient.get<PaginatedResult<QueueItem>>(`${path}/queue`, { params })).data,
    review: (id: string, data: { decision: 'APPROVED' | 'RETURNED'; version: number; comment: string }) =>
        apiClient.patch(`${path}/queue/${id}`, data),
};

export function termLabel(term: { name: string; academicYear: { name: string } }) {
    return `${term.academicYear.name} · ${term.name}`;
}
