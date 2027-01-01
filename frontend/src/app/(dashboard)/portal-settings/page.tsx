'use client';

import { FormEvent, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
    Divider, List, ListItem, ListItemText, Stack, TextField, Typography,
} from '@mui/material';
import { AutoAwesomeOutlined, HistoryOutlined } from '@mui/icons-material';
import { api } from '@/lib/api';
import { PortalConfiguration, PortalProposal, usePortal } from '@/lib/portal';

const examples = [
    'Use the ocean theme. Rename students to "Learners".',
    'Change the portal title to "Engineering Campus".',
    'Add a required text field called "Degree programme".',
    'Hide payments. Rename classes to "Cohorts".',
    'Set the welcome message to "Course registration is open".',
];
const features = { attendance: 'Attendance', grades: 'Grades', payments: 'Fees & Payments' };
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

interface Revision {
    version: number;
    summary: string;
    restoredVersion: number | null;
    createdAt: string;
}

function describeChanges(current: PortalConfiguration, candidate: PortalConfiguration) {
    const changes: string[] = [];
    if (current.title !== candidate.title) changes.push(candidate.title ? `Portal title → ${candidate.title}` : 'Use the institution name as the title');
    if (current.theme !== candidate.theme) changes.push(`Theme → ${candidate.theme}`);
    if (current.welcomeMessage !== candidate.welcomeMessage) changes.push(candidate.welcomeMessage ? `Welcome message → ${candidate.welcomeMessage}` : 'Clear the welcome message');
    for (const key of Object.keys(features) as (keyof typeof features)[]) {
        if (current.features[key] !== candidate.features[key]) changes.push(`${features[key]} → ${candidate.features[key] ? 'Enabled' : 'Hidden and disabled'}`);
    }
    for (const key of Object.keys(current.labels) as (keyof PortalConfiguration['labels'])[]) {
        if (current.labels[key] !== candidate.labels[key]) changes.push(`${current.labels[key]} → ${candidate.labels[key]}`);
    }
    for (const field of candidate.studentFields) {
        const previous = current.studentFields.find(({ key }) => key === field.key);
        if (!previous || JSON.stringify(previous) !== JSON.stringify(field)) {
            changes.push(`${previous ? 'Update' : 'Add'} student field ${field.label} (${field.type}${field.required ? ', required on create' : ''})`);
        }
    }
    for (const field of current.studentFields) {
        if (!candidate.studentFields.some(({ key }) => key === field.key)) changes.push(`Hide student field ${field.label}`);
    }
    return changes;
}

export default function PortalSettingsPage() {
    const client = useQueryClient();
    const portal = usePortal();
    const [prompt, setPrompt] = useState('');
    const [proposal, setProposal] = useState<PortalProposal | null>(null);
    const [restoreVersion, setRestoreVersion] = useState<number | null>(null);
    const [notice, setNotice] = useState('');
    const revisions = useQuery<Revision[]>({
        queryKey: ['portal-revisions'],
        queryFn: async () => (await api.getPortalRevisions()).data,
    });
    const preview = useMutation({
        mutationFn: async () => (await api.previewPortal(prompt.trim())).data as PortalProposal,
        onSuccess: setProposal,
    });
    const publish = useMutation({
        mutationFn: async () => {
            if (restoreVersion !== null) return api.restorePortal(portal.version, restoreVersion);
            if (!proposal) throw new Error('Preview a change first.');
            return api.publishPortal({ baseVersion: proposal.baseVersion, configuration: proposal.configuration });
        },
        onSuccess: ({ data }) => {
            setNotice(restoreVersion === null ? `Portal version ${data.version} is live.` : `Restored version ${restoreVersion} as version ${data.version}.`);
            setProposal(null);
            setRestoreVersion(null);
            void client.invalidateQueries({ queryKey: ['portal-configuration'] });
            void client.invalidateQueries({ queryKey: ['portal-revisions'] });
        },
    });
    const error = publish.error ?? preview.error;
    const message = isAxiosError(error) ? error.response?.data?.message : error?.message;
    const changes = proposal ? describeChanges(portal.configuration, proposal.configuration) : [];

    function requestPreview(event: FormEvent) {
        event.preventDefault();
        publish.reset();
        setNotice('');
        setProposal(null);
        preview.mutate();
    }

    return (
        <Stack spacing={3}>
            <Box>
                <Typography variant="h4" component="h1">Portal settings</Typography>
                <Typography color="text.secondary" sx={{ mt: 0.75 }}>Describe a change, review its effects and publish it for your institution.</Typography>
            </Box>
            {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
            {error && <Alert severity="error">{Array.isArray(message) ? message.join('. ') : message || 'Could not update the portal.'}</Alert>}
            <Card>
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack spacing={2} component="form" onSubmit={requestPreview}>
                        <Stack direction="row" gap={1.25} alignItems="center">
                            <AutoAwesomeOutlined color="primary" />
                            <Typography variant="h6" component="h2">Customize your portal</Typography>
                        </Stack>
                        <TextField label="What would you like to change?" value={prompt} multiline minRows={3} required
                            onChange={(event) => setPrompt(event.target.value)} inputProps={{ maxLength: 1_600 }}
                            helperText="Change the title, theme, labels, enabled features or student intake fields. Keep personal records out of the request." />
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                            {examples.map((example) => <Chip key={example} label={example} variant="outlined"
                                onClick={() => setPrompt(example)} sx={{ height: 'auto', '& .MuiChip-label': { py: 0.7, whiteSpace: 'normal' } }} />)}
                        </Box>
                        <Box><Button type="submit" variant="contained" disabled={preview.isPending || prompt.trim().length < 3}>
                            {preview.isPending ? 'Preparing preview…' : 'Preview changes'}
                        </Button></Box>
                    </Stack>
                </CardContent>
            </Card>
            {proposal && <Card component="section" aria-label="Proposed portal changes">
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack spacing={2}>
                        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" justifyContent="space-between">
                            <Typography variant="h6" component="h2">Review changes</Typography>
                            <Chip size="small" label={{ groq: 'AI proposal via Groq', openai: 'AI proposal via OpenAI', local: 'Local rules preview' }[proposal.source]} />
                        </Stack>
                        {proposal.notice && <Alert severity="info">{proposal.notice}</Alert>}
                        <Typography>{proposal.summary}</Typography>
                        {changes.length > 0 && <List dense disablePadding>
                            {changes.map((change) => <ListItem key={change} disableGutters><ListItemText primary={change} /></ListItem>)}
                        </List>}
                        {changes.length > 0 && <Box><Button variant="contained" disabled={publish.isPending || portal.isFetching}
                            onClick={() => publish.mutate()}>Publish changes</Button></Box>}
                    </Stack>
                </CardContent>
            </Card>}
            <Card component="section" aria-label="Portal revision history">
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack direction="row" alignItems="center" gap={1}>
                        <HistoryOutlined color="primary" />
                        <Typography component="h2" variant="h6">Version history</Typography>
                        <Chip size="small" label={`Version ${portal.version}`} variant="outlined" sx={{ ml: 'auto' }} />
                    </Stack>
                    {revisions.isError && <Alert severity="error" sx={{ mt: 2 }}>Version history could not be loaded.</Alert>}
                    {revisions.isLoading && <Typography role="status" sx={{ mt: 2 }}>Loading history…</Typography>}
                    <List disablePadding sx={{ mt: 2 }}>
                        {revisions.data?.map((revision) => <ListItem key={revision.version} disableGutters sx={{ gap: 2 }}>
                            <ListItemText primary={`Version ${revision.version} · ${revision.summary}`}
                                secondary={dateFormat.format(new Date(revision.createdAt))} />
                            <Button size="small" disabled={revision.version === portal.version} onClick={() => setRestoreVersion(revision.version)}>Restore</Button>
                        </ListItem>)}
                        <Divider />
                        <ListItem disableGutters sx={{ gap: 2 }}>
                            <ListItemText primary="Version 0 · Default portal" />
                            <Button size="small" disabled={portal.version === 0} onClick={() => setRestoreVersion(0)}>Restore</Button>
                        </ListItem>
                    </List>
                </CardContent>
            </Card>
            <Dialog open={restoreVersion !== null} onClose={() => { if (!publish.isPending) setRestoreVersion(null); }}>
                <DialogTitle>Restore version {restoreVersion}?</DialogTitle>
                <DialogContent>These settings will become a new version. Institution records and previous versions will be retained.</DialogContent>
                <DialogActions>
                    <Button disabled={publish.isPending} onClick={() => setRestoreVersion(null)}>Cancel</Button>
                    <Button variant="contained" disabled={publish.isPending} onClick={() => publish.mutate()}>Restore version</Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
}
