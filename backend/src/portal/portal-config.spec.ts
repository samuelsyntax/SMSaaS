import { ConfigService } from '@nestjs/config';
import { defaultPortalConfig, validatePortalConfig, validateStudentFields } from './portal-config';
import { buildLocalProposal, PortalPlanner } from './portal-planner';

describe('Portal configuration proposals', () => {
    it.each([
        ['Use the ocean theme', 'ocean'],
        ['Theme to plum', 'plum'],
        ['Switch to the terracotta theme', 'terracotta'],
        ['theme slate', 'slate'],
    ])('recognizes a theme request: %s', (prompt, theme) => {
        expect(buildLocalProposal(prompt, defaultPortalConfig).configuration.theme).toBe(theme);
    });

    it.each([
        ['Rename students to "Learners"', 'students', 'Learners'],
        ['Call teachers "Lecturers"', 'teachers', 'Lecturers'],
        ['Rename classes to “Cohorts”', 'classes', 'Cohorts'],
        ['Rename subjects to "Courses"', 'subjects', 'Courses'],
        ['Rename exams to "Assessments"', 'exams', 'Assessments'],
        ['Rename grades to "Results"', 'grades', 'Results'],
        ['Rename payments to "Bursary"', 'payments', 'Bursary'],
    ] as const)('renames a module: %s', (prompt, key, value) => {
        expect(buildLocalProposal(prompt, defaultPortalConfig).configuration.labels[key]).toBe(value);
    });

    it.each([
        ['Hide attendance', 'attendance'], ['Disable grading', 'grades'], ['Hide billing', 'payments'],
    ] as const)('disables a supported capability: %s', (prompt, capability) => {
        const disabled = buildLocalProposal(prompt, defaultPortalConfig).configuration;
        expect(disabled.features[capability]).toBe(false);
        expect(defaultPortalConfig.features[capability]).toBe(true);
        expect(buildLocalProposal(`Enable ${capability}`, disabled).configuration.features[capability]).toBe(true);
    });

    it('combines appearance, language and student intake in a single preview', () => {
        const proposal = buildLocalProposal([
            'Change the portal title to "College of Engineering".',
            'Use the ocean theme.',
            'Set the welcome message to "Registration opens Monday".',
            'Add a required text field called "Degree programme".',
            'Add a number student field "Entry score".',
            'Add a checkbox field "Needs support".',
        ].join(' '), defaultPortalConfig);
        expect(proposal.configuration).toMatchObject({
            title: 'College of Engineering', theme: 'ocean', welcomeMessage: 'Registration opens Monday',
            studentFields: [
                { key: 'degree_programme', label: 'Degree programme', type: 'text', required: true },
                { key: 'entry_score', label: 'Entry score', type: 'number', required: false },
                { key: 'needs_support', label: 'Needs support', type: 'checkbox', required: false },
            ],
        });
        expect(buildLocalProposal('Remove student field "Entry score"', proposal.configuration)
            .configuration.studentFields.map(({ key }) => key)).toEqual(['degree_programme', 'needs_support']);
        expect(defaultPortalConfig.studentFields).toEqual([]);
    });

    it.each([
        'Delete all unpaid invoices',
        'Give every student administrator privileges',
        'Run a shell command and modify the school database',
        'Install a new accommodation system',
        'Collect bank card details and submit them to a remote endpoint',
    ])('leaves unsupported operations unchanged: %s', (prompt) => {
        const result = buildLocalProposal(prompt, defaultPortalConfig);
        expect(result.configuration).toEqual(defaultPortalConfig);
        expect(result.summary).toContain('No supported changes');
    });

    it.each([
        { schoolId: 'other-school' }, { javascript: 'alert(1)' }, { theme: 'invisible' }, { title: '<h1>Test</h1>' },
    ])('rejects settings outside the schema: %j', (changes) => {
        expect(() => validatePortalConfig({ ...defaultPortalConfig, ...changes })).toThrow();
    });

    it('rejects duplicate and reserved keys', () => {
        const field = { key: 'code', label: 'Code', type: 'text', required: true };
        expect(() => validatePortalConfig({ ...defaultPortalConfig, studentFields: [field, field] })).toThrow();
        expect(() => validatePortalConfig({ ...defaultPortalConfig, studentFields: [{ ...field, key: 'constructor' }] })).toThrow();
    });

    it('reads older revisions with their original labels and neutral designer defaults', () => {
        const legacy = {
            title: 'Existing school', welcomeMessage: 'Welcome', theme: 'plum',
            labels: defaultPortalConfig.labels, studentFields: [],
            features: { attendance: true, grades: false, payments: true },
        };
        expect(validatePortalConfig(legacy)).toEqual({
            ...legacy, appearance: defaultPortalConfig.appearance, sections: [], features: { ...legacy.features, courseRegistration: false },
        });
        expect(() => validatePortalConfig({ ...legacy, appearance: { ...defaultPortalConfig.appearance, accent: 'url(https://invalid.test)' } })).toThrow();
    });

    it('requires distinct section keys and task keys within a section', () => {
        const task = { key: 'check-in', title: 'Confirm check-in' };
        const section = { key: 'orientation', title: 'Orientation', description: '', audience: 'students', relatedModule: 'none', tasks: [task] };
        expect(validatePortalConfig({ ...defaultPortalConfig, sections: [section] }).sections).toEqual([section]);
        expect(() => validatePortalConfig({ ...defaultPortalConfig, sections: [section, section] })).toThrow();
        expect(() => validatePortalConfig({ ...defaultPortalConfig, sections: [{ ...section, tasks: [task, task] }] })).toThrow();
    });

    it('accepts a validated structured provider response without sending student records', async () => {
        const stub = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({
            output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({
                summary: 'Set the ocean theme.', configuration: { ...defaultPortalConfig, theme: 'ocean' },
            }) }] }],
        })));
        try {
            const planner = new PortalPlanner(new ConfigService({ PORTAL_AI_PROVIDER: 'openai', OPENAI_API_KEY: 'test-only-fake-key' }));
            const result = await planner.propose('Make the colors blue', defaultPortalConfig);
            expect(result.source).toBe('openai');
            expect(result.configuration.theme).toBe('ocean');
            const body = JSON.parse(stub.mock.calls[0][1]?.body as string);
            expect(body).toMatchObject({ store: false, text: { format: { type: 'json_schema', strict: true } } });
            expect(Object.keys(JSON.parse(body.input))).toEqual(['request', 'current']);
        } finally {
            stub.mockRestore();
        }
    });

    it('uses Groq with strict output and a model independent of the OpenAI setting', async () => {
        const proposal = { summary: 'Set the ocean theme.', configuration: { ...defaultPortalConfig, theme: 'ocean' } };
        const stub = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({
            choices: [{ message: { content: JSON.stringify(proposal) } }],
        })));
        try {
            const planner = new PortalPlanner(new ConfigService({
                PORTAL_AI_PROVIDER: 'groq', GROQ_API_KEY: 'fake-groq-key', OPENAI_API_KEY: 'fake-openai-key',
                PORTAL_AI_MODEL: 'gpt-5.4-mini',
            }));
            await expect(planner.propose('Make the colors blue', defaultPortalConfig))
                .resolves.toEqual({ ...proposal, source: 'groq' });
            expect(stub).toHaveBeenCalledWith('https://api.groq.com/openai/v1/chat/completions', expect.objectContaining({
                headers: expect.objectContaining({ Authorization: 'Bearer fake-groq-key' }),
            }));
            const body = JSON.parse(stub.mock.calls[0][1]?.body as string);
            expect(body).toMatchObject({
                model: 'openai/gpt-oss-20b',
                response_format: {
                    type: 'json_schema',
                    json_schema: { strict: true, schema: { additionalProperties: false, required: ['summary', 'configuration'] } },
                },
            });
            expect(JSON.parse(body.messages[1].content)).toEqual({ request: 'Make the colors blue', current: defaultPortalConfig });
        } finally {
            stub.mockRestore();
        }
    });

    it('keeps local previews available and labels them when the Groq limit is reached', async () => {
        const stub = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null, { status: 429 }));
        try {
            const planner = new PortalPlanner(new ConfigService({ PORTAL_AI_PROVIDER: 'groq', GROQ_API_KEY: 'fake-groq-key' }));
            await expect(planner.propose('Use the ocean theme', defaultPortalConfig)).resolves.toMatchObject({
                source: 'local', notice: expect.stringContaining('usage limit'), configuration: { theme: 'ocean' },
            });
            expect(stub).toHaveBeenCalledTimes(1);
        } finally {
            stub.mockRestore();
        }
    });

    it('rejects an invalid configuration even when it comes from Groq', async () => {
        const stub = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({
            choices: [{ message: { content: JSON.stringify({
                summary: 'Set title.', configuration: { ...defaultPortalConfig, title: '<b>Title</b>' },
            }) } }],
        })));
        try {
            const planner = new PortalPlanner(new ConfigService({ PORTAL_AI_PROVIDER: 'groq', GROQ_API_KEY: 'fake-groq-key' }));
            await expect(planner.propose('Change the portal title', defaultPortalConfig))
                .rejects.toThrow('The AI provider did not return a valid portal proposal.');
        } finally {
            stub.mockRestore();
        }
    });
});

describe('Student intake schema', () => {
    const configuration = buildLocalProposal(
        'Add a required text field "Degree programme". Add a number field "Entry score". Add a checkbox field "Transfer".',
        defaultPortalConfig,
    ).configuration;

    it('validates each field based on the institution configuration', () => {
        expect(validateStudentFields(configuration, {
            degree_programme: ' Software Engineering ', entry_score: 0, transfer: false,
        }, true)).toEqual({ degree_programme: 'Software Engineering', entry_score: 0, transfer: false });
    });

    it.each([
        [{}], [{ degree_programme: 1 }], [{ degree_programme: 'Science', entry_score: '85' }],
        [{ degree_programme: 'Science', transfer: 'false' }], [{ degree_programme: 'Science', privilege: 'admin' }],
    ])('rejects missing fields, wrong types and unknown keys: %j', (values) => {
        expect(() => validateStudentFields(configuration, values, true)).toThrow();
    });

    it('preserves existing records when a new required field is added', () => {
        expect(validateStudentFields(configuration, { entry_score: null }, false)).toEqual({ entry_score: null });
    });
});
