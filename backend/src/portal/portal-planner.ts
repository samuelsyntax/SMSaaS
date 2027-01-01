import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { PortalConfig, optionalFeatures, proposalSchema, themes, validatePortalConfig } from './portal-config';

type Proposal = z.infer<typeof proposalSchema>;
type Field = PortalConfig['studentFields'][number];

export function buildLocalProposal(prompt: string, current: PortalConfig): Proposal {
    const configuration = structuredClone(current);
    const changes: string[] = [];
    const theme = themes.find((value) => new RegExp(`\\b${value}\\s+theme\\b|\\btheme\\s+(?:to\\s+)?${value}\\b`, 'i').test(prompt));
    if (theme && configuration.theme !== theme) {
        configuration.theme = theme;
        changes.push(`Set the ${theme} theme`);
    }

    const aliases = {
        attendance: 'attendance', grades: 'grades|grading', payments: 'fees|payments|billing|fees and payments',
        courseRegistration: 'course registration|registration',
    };
    const featureNames = { attendance: 'attendance', grades: 'grades', payments: 'payments', courseRegistration: 'course registration' };
    for (const feature of optionalFeatures) {
        const action = new RegExp(`\\b(hide|disable|show|enable)\\s+(?:the\\s+)?(?:${aliases[feature]})\\b`, 'i').exec(prompt)?.[1].toLowerCase();
        if (!action) continue;
        const next = action === 'show' || action === 'enable';
        if (configuration.features[feature] === next) continue;
        configuration.features[feature] = next;
        changes.push(`${next ? 'Enable' : 'Hide'} ${featureNames[feature]}`);
    }

    for (const key of Object.keys(configuration.labels) as (keyof PortalConfig['labels'])[]) {
        const rename = new RegExp(`\\b(?:rename|call)\\s+${key}\\s+(?:to\\s+)?["“]([^"”]+)["”]`, 'i').exec(prompt)?.[1]?.trim();
        if (rename && rename !== configuration.labels[key]) {
            configuration.labels[key] = rename;
            changes.push(`Rename ${key} to ${rename}`);
        }
    }

    for (const [key, pattern, summary] of [
        ['title', /\b(?:portal title|portal name)\s+(?:to\s+)?["“]([^"”]+)["”]/i, 'Update the portal title'],
        ['welcomeMessage', /\bwelcome message\s+(?:to\s+)?["“]([^"”]+)["”]/i, 'Update the welcome message'],
    ] as const) {
        const value = pattern.exec(prompt)?.[1]?.trim();
        if (value && value !== configuration[key]) {
            configuration[key] = value;
            changes.push(summary);
        }
    }

    for (const match of prompt.matchAll(/\badd\s+(?:a\s+)?(required\s+)?(text|number|checkbox)\s+(?:student\s+)?field\s+(?:called\s+)?["“]([^"”]+)["”]/gi)) {
        const label = match[3].trim();
        const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        if (configuration.studentFields.some((field) => field.key === key)) continue;
        configuration.studentFields.push({ key, label, type: match[2].toLowerCase() as Field['type'], required: Boolean(match[1]) });
        changes.push(`Add the ${label} student field`);
    }
    for (const match of prompt.matchAll(/\bremove\s+(?:the\s+)?(?:student\s+)?field\s+["“]([^"”]+)["”]/gi)) {
        const remaining = configuration.studentFields.filter(({ label }) => label.toLowerCase() !== match[1].trim().toLowerCase());
        if (remaining.length !== configuration.studentFields.length) {
            configuration.studentFields = remaining;
            changes.push(`Hide the ${match[1]} student field`);
        }
    }

    return {
        configuration: changes.length ? validatePortalConfig(configuration) : structuredClone(current),
        summary: changes.length ? changes.join('. ').slice(0, 230) + '.' : 'No supported changes were identified. Try an example request.',
    };
}

const instructions = [
    'Return JSON with exactly two top-level properties: summary and configuration. Put the complete proposed portal configuration under configuration and a short description under summary.',
    'Preserve every current value the request does not change.',
    'Use only supported fields. You cannot modify accounts, permissions, tenant records, integrations, code, or payment rules.',
    'Appearance supports a six-digit hex accent, a monogram of at most four letters or digits, sidebar or top navigation, overview or tasks first on home, and a plain, gradient or pattern banner. Use empty strings for the default accent and monogram.',
    'Sections are navigable information pages or personal checklists. Each section has a unique lowercase hyphenated key, title, description, an audience, an optional related module represented by "none" when absent, and up to eight tasks with distinct keys. Retain section and task keys when revising a published workflow. Remove a section only when requested.',
    'If a request is unsupported, keep the configuration unchanged and briefly say why. Explain partial support when applicable.',
    'Use short plain-text labels and stable unique snake_case keys for intake fields. Preserve existing student field keys when relabeling.',
].join(' ');

const { $schema, ...schema } = z.toJSONSchema(proposalSchema, { target: 'draft-7' });
const structuredProposal = { name: 'portal_proposal', strict: true, schema };

type PlannerProposal = Proposal & { source: 'groq' | 'openai' | 'local'; notice?: string };

@Injectable()
export class PortalPlanner {
    constructor(private readonly config: ConfigService) {}

    async propose(prompt: string, current: PortalConfig): Promise<PlannerProposal> {
        const groqKey = this.config.get<string>('GROQ_API_KEY')?.trim();
        const openaiKey = this.config.get<string>('OPENAI_API_KEY')?.trim();
        const provider = this.config.get<string>('PORTAL_AI_PROVIDER')?.trim()
            || (groqKey ? 'groq' : openaiKey ? 'openai' : 'local');

        if (provider === 'local') return { ...buildLocalProposal(prompt, current), source: 'local' };
        if (provider !== 'groq' && provider !== 'openai') {
            throw new ServiceUnavailableException('The portal AI provider setting is invalid.');
        }

        const isGroq = provider === 'groq';
        const apiKey = isGroq ? groqKey : openaiKey;
        if (!apiKey) return { ...buildLocalProposal(prompt, current), source: 'local' };

        const input = JSON.stringify({ request: prompt, current });
        const endpoint = isGroq ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.openai.com/v1/responses';
        const groqModel = this.config.get<string>('GROQ_MODEL')?.trim() || 'openai/gpt-oss-20b';
        const body = isGroq ? {
            model: groqModel,
            ...(groqModel.startsWith('openai/gpt-oss-') && { reasoning_effort: 'low' }),
            max_completion_tokens: 2_500,
            messages: [{ role: 'system', content: instructions }, { role: 'user', content: input }],
            response_format: { type: 'json_schema', json_schema: structuredProposal },
        } : {
            model: this.config.get<string>('PORTAL_AI_MODEL') || 'gpt-5-mini',
            store: false,
            max_output_tokens: 2_500,
            instructions,
            input,
            text: { format: { type: 'json_schema', ...structuredProposal } },
        };

        let response: Response;
        try {
            response = await fetch(endpoint, {
                method: 'POST',
                headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(30_000),
            });
        } catch {
            throw new ServiceUnavailableException('The AI provider could not be reached.');
        }

        if (isGroq && response.status === 429) {
            await response.body?.cancel().catch(() => undefined);
            return {
                ...buildLocalProposal(prompt, current),
                source: 'local',
                notice: 'Groq reached its usage limit. This preview uses local rules. Try the AI preview again later.',
            };
        }
        if (!response.ok) {
            await response.body?.cancel().catch(() => undefined);
            throw new ServiceUnavailableException('The AI provider could not create a proposal.');
        }

        try {
            const payload = await response.json();
            const output = isGroq ? payload.choices?.[0]?.message?.content
                : payload.output?.find((item: { type: string }) => item.type === 'message')
                    ?.content?.find((item: { type: string }) => item.type === 'output_text')?.text;
            const proposal = proposalSchema.parse(JSON.parse(output));
            return { summary: proposal.summary, configuration: validatePortalConfig(proposal.configuration), source: provider };
        } catch {
            throw new ServiceUnavailableException('The AI provider did not return a valid portal proposal.');
        }
    }
}
