import { z } from 'zod';

const plainText = (max: number) => z.string().max(max).regex(/^[^<>\r\n]*$/);
const label = plainText(32).min(2);

export const themes = ['forest', 'ocean', 'plum', 'slate', 'terracotta'] as const;
export const optionalFeatures = ['attendance', 'grades', 'payments', 'courseRegistration'] as const;
export type PortalFeature = typeof optionalFeatures[number];

const appearanceSchema = z.strictObject({
    accent: z.string().regex(/^(#[0-9a-fA-F]{6})?$/),
    monogram: z.string().regex(/^[\p{L}\p{N}]{0,4}$/u),
    navigation: z.enum(['sidebar', 'top']),
    homeLayout: z.enum(['overview', 'tasks']),
    banner: z.enum(['plain', 'gradient', 'pattern']),
});

const sectionKey = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/);
const sectionSchema = z.strictObject({
    key: sectionKey,
    title: plainText(48).min(2),
    description: plainText(500),
    audience: z.enum(['everyone', 'students', 'guardians', 'staff', 'admins']),
    relatedModule: z.enum(['none', ...optionalFeatures]),
    tasks: z.array(z.strictObject({ key: sectionKey, title: plainText(120).min(2) })).max(8),
});

export const portalConfigSchema = z.strictObject({
    title: plainText(80),
    welcomeMessage: plainText(220),
    theme: z.enum(themes),
    appearance: appearanceSchema,
    labels: z.strictObject({ students: label, teachers: label, classes: label, subjects: label, exams: label, grades: label, payments: label }),
    features: z.strictObject({ attendance: z.boolean(), grades: z.boolean(), payments: z.boolean(), courseRegistration: z.boolean() }),
    studentFields: z.array(z.strictObject({
        key: z.string().regex(/^[a-z][a-z0-9_]{0,31}$/),
        label,
        type: z.enum(['text', 'number', 'checkbox']),
        required: z.boolean(),
    })).max(8),
    sections: z.array(sectionSchema).max(8),
});

export type PortalConfig = z.infer<typeof portalConfigSchema>;
export type PortalSection = PortalConfig['sections'][number];
export const defaultPortalConfig: PortalConfig = {
    title: '', welcomeMessage: '', theme: 'forest',
    appearance: { accent: '', monogram: '', navigation: 'sidebar', homeLayout: 'overview', banner: 'pattern' },
    labels: { students: 'Students', teachers: 'Teachers', classes: 'Classes', subjects: 'Subjects', exams: 'Exams', grades: 'Grades', payments: 'Fees & Payments' },
    features: { attendance: true, grades: true, payments: true, courseRegistration: false },
    studentFields: [],
    sections: [],
};

export const proposalSchema = z.strictObject({ summary: plainText(240).min(1), configuration: portalConfigSchema });

// Supply new fields when reading revisions published before the designer existed.
const compatiblePortalConfig = portalConfigSchema.extend({
    appearance: appearanceSchema.default(defaultPortalConfig.appearance),
    features: portalConfigSchema.shape.features.extend({ courseRegistration: z.boolean().default(false) }),
    sections: portalConfigSchema.shape.sections.default([]),
});

export function canViewPortalSection(audience: PortalSection['audience'], role: string) {
    if (role === 'SCHOOL_ADMIN' || audience === 'everyone') return true;
    return { students: role === 'STUDENT', guardians: role === 'PARENT', staff: role === 'TEACHER', admins: false }[audience];
}

export function validatePortalConfig(value: unknown): PortalConfig {
    const configuration = compatiblePortalConfig.parse(value);
    const keys = configuration.studentFields.map(({ key }) => key);
    if (new Set(keys).size !== keys.length || keys.some((key) => ['__proto__', 'constructor', 'prototype'].includes(key))) {
        throw new Error('Student field keys must be distinct and cannot be reserved names');
    }
    const sections = configuration.sections.map(({ key }) => key);
    if (new Set(sections).size !== sections.length || configuration.sections.some(({ tasks }) => new Set(tasks.map(({ key }) => key)).size !== tasks.length)) {
        throw new Error('Section keys and checklist item keys within a section must be distinct');
    }
    return configuration;
}

export function validateStudentFields(configuration: PortalConfig, values: Record<string, unknown>, creating: boolean) {
    const result: Record<string, string | number | boolean | null> = {};
    const supported = new Set(configuration.studentFields.map(({ key }) => key));
    if (Object.keys(values).some((key) => !supported.has(key))) throw new Error('Unrecognized student field');
    for (const field of configuration.studentFields) {
        const present = Object.prototype.hasOwnProperty.call(values, field.key);
        if (!present && !creating) continue;
        const value = values[field.key];
        if (value == null || value === '') {
            if (field.required) throw new Error(`${field.label} is required`);
            if (present) result[field.key] = null;
            continue;
        }
        const schema = { text: z.string().trim().min(1).max(240), number: z.number().finite(), checkbox: z.boolean() }[field.type];
        const parsed = schema.safeParse(value);
        if (!parsed.success) throw new Error(`${field.label} has an invalid value`);
        result[field.key] = parsed.data;
    }
    return result;
}
