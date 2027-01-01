import { z } from 'zod';

const plainText = (max: number) => z.string().max(max).regex(/^[^<>\r\n]*$/);
const label = plainText(32).min(2);

export const themes = ['forest', 'ocean', 'plum', 'slate', 'terracotta'] as const;
export const optionalFeatures = ['attendance', 'grades', 'payments'] as const;
export type PortalFeature = typeof optionalFeatures[number];

export const portalConfigSchema = z.strictObject({
    title: plainText(80),
    welcomeMessage: plainText(220),
    theme: z.enum(themes),
    labels: z.strictObject({ students: label, teachers: label, classes: label, subjects: label, exams: label, grades: label, payments: label }),
    features: z.strictObject({ attendance: z.boolean(), grades: z.boolean(), payments: z.boolean() }),
    studentFields: z.array(z.strictObject({
        key: z.string().regex(/^[a-z][a-z0-9_]{0,31}$/),
        label,
        type: z.enum(['text', 'number', 'checkbox']),
        required: z.boolean(),
    })).max(8),
});

export type PortalConfig = z.infer<typeof portalConfigSchema>;
export const defaultPortalConfig: PortalConfig = {
    title: '', welcomeMessage: '', theme: 'forest',
    labels: { students: 'Students', teachers: 'Teachers', classes: 'Classes', subjects: 'Subjects', exams: 'Exams', grades: 'Grades', payments: 'Fees & Payments' },
    features: { attendance: true, grades: true, payments: true },
    studentFields: [],
};

export const proposalSchema = z.strictObject({ summary: plainText(240).min(1), configuration: portalConfigSchema });

export function validatePortalConfig(value: unknown): PortalConfig {
    const configuration = portalConfigSchema.parse(value);
    const keys = configuration.studentFields.map(({ key }) => key);
    if (new Set(keys).size !== keys.length || keys.some((key) => ['__proto__', 'constructor', 'prototype'].includes(key))) {
        throw new Error('Student field keys must be distinct and cannot be reserved names');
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
