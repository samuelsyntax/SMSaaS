'use client';

import { useState } from 'react';
import { Avatar, Box, Button, Card, CardContent, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { portalBanner, portalPalette } from '@/components/providers/PortalTheme';
import { PortalConfiguration, PortalState } from '@/lib/portal';
import { PortalSectionsEditor } from './PortalSectionsEditor';

const presets = ['forest', 'ocean', 'plum', 'slate', 'terracotta'] as const;

export const portalFeatures = { attendance: 'Attendance', grades: 'Grades', payments: 'Fees & Payments', courseRegistration: 'Course registration' };
const moduleNames = { students: 'Students', teachers: 'Teachers', classes: 'Classes', subjects: 'Subjects', exams: 'Exams', grades: 'Grades', payments: 'Payments' };

export function PortalDesigner({ current, onReview }: { current: PortalState; onReview: (draft: PortalState) => void }) {
    const [draft, setDraft] = useState<PortalState | null>(null);
    const { version, configuration } = draft ?? current;
    const { appearance } = configuration;
    const palette = portalPalette(configuration.theme, appearance.accent);
    const colorsValid = /^(#[0-9a-f]{6})?$/i.test(appearance.accent);
    const monogramValid = new RegExp('^[\\p{L}\\p{N}]{0,4}$', 'u').test(appearance.monogram);
    const labelsValid = Object.values(configuration.labels).every((label) => label.trim().length >= 2 && !/[<>]/.test(label));
    const safeCopy = !/[<>]/.test(configuration.title + configuration.welcomeMessage);
    const fieldKeys = configuration.studentFields.map(({ key }) => key);
    const fieldsValid = new Set(fieldKeys).size === fieldKeys.length &&
        configuration.studentFields.every(({ key, label }) => /^[a-z][a-z0-9_]{0,31}$/.test(key) &&
            !['constructor', 'prototype'].includes(key) && label.trim().length >= 2 && !/[<>]/.test(label));
    const sectionsValid = configuration.sections.every(({ title, description, tasks }) =>
        title.trim().length >= 2 && !/[<>]/.test(title + description) &&
        tasks.every((task) => task.title.trim().length >= 2 && !/[<>]/.test(task.title)));

    function update(changes: Partial<PortalConfiguration>) {
        setDraft({ version, configuration: { ...configuration, ...changes } });
    }

    function updateAppearance<K extends keyof PortalConfiguration['appearance']>(key: K, value: PortalConfiguration['appearance'][K]) {
        update({ appearance: { ...appearance, [key]: value } });
    }

    function updateField(index: number, changes: Partial<PortalConfiguration['studentFields'][number]>) {
        update({ studentFields: configuration.studentFields.map((field, position) => position === index ? { ...field, ...changes } : field) });
    }

    return <Card component="section" aria-label="Portal designer">
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
            <Box component="form" onSubmit={(event) => { event.preventDefault(); onReview({ version, configuration }); }}
                sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,3fr) minmax(0,2fr)' }, gap: 3 }}>
                <Stack spacing={2}>
                    <Typography variant="h6" component="h2">Portal designer</Typography>
                    <TextField label="Portal title" value={configuration.title} placeholder="Use the institution name"
                        inputProps={{ maxLength: 80 }} onChange={(event) => update({ title: event.target.value })} />
                    <TextField label="Welcome message" value={configuration.welcomeMessage} inputProps={{ maxLength: 220 }}
                        onChange={(event) => update({ welcomeMessage: event.target.value })} />
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))' }, gap: 2 }}>
                        <TextField select label="Color preset" value={configuration.theme}
                            onChange={(event) => update({ theme: event.target.value as PortalConfiguration['theme'], appearance: { ...appearance, accent: '' } })}>
                            {presets.map((preset) => <MenuItem key={preset} value={preset} sx={{ textTransform: 'capitalize' }}>{preset}</MenuItem>)}
                        </TextField>
                        <TextField label="Custom accent" value={appearance.accent} placeholder="#245A84" error={!colorsValid}
                            inputProps={{ maxLength: 7 }} onChange={(event) => updateAppearance('accent', event.target.value)} />
                        <TextField label="Monogram" value={appearance.monogram} placeholder="Up to 4 characters" error={!monogramValid}
                            inputProps={{ maxLength: 4 }} onChange={(event) => updateAppearance('monogram', event.target.value)} />
                        <TextField select label="Navigation" value={appearance.navigation}
                            onChange={(event) => updateAppearance('navigation', event.target.value as typeof appearance.navigation)}>
                            <MenuItem value="sidebar">Sidebar</MenuItem><MenuItem value="top">Top bar</MenuItem>
                        </TextField>
                        <TextField select label="Home page order" value={appearance.homeLayout}
                            onChange={(event) => updateAppearance('homeLayout', event.target.value as typeof appearance.homeLayout)}>
                            <MenuItem value="overview">Overview first</MenuItem><MenuItem value="tasks">Quick access first</MenuItem>
                        </TextField>
                        <TextField select label="Welcome banner" value={appearance.banner}
                            onChange={(event) => updateAppearance('banner', event.target.value as typeof appearance.banner)}>
                            <MenuItem value="plain">Solid</MenuItem><MenuItem value="gradient">Gradient</MenuItem><MenuItem value="pattern">Pattern</MenuItem>
                        </TextField>
                    </Box>
                    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
                        <Typography component="legend" fontWeight={700}>Enabled modules</Typography>
                        {Object.entries(portalFeatures).map(([key, label]) => {
                            const feature = key as keyof PortalConfiguration['features'];
                            return <FormControlLabel key={key} label={label} control={<Checkbox checked={configuration.features[feature]}
                                onChange={(_, enabled) => update({ features: { ...configuration.features, [feature]: enabled } })} />} />;
                        })}
                    </Box>
                    <Box component="details">
                        <Typography component="summary" fontWeight={700} sx={{ cursor: 'pointer' }}>Module names</Typography>
                        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))' }, gap: 2, mt: 1.5 }}>
                            {Object.entries(moduleNames).map(([key, label]) => {
                                const module = key as keyof PortalConfiguration['labels'];
                                return <TextField key={key} label={`${label} label`} value={configuration.labels[module]}
                                    inputProps={{ maxLength: 32 }} onChange={(event) => update({ labels: { ...configuration.labels, [module]: event.target.value } })} />;
                            })}
                        </Box>
                    </Box>
                    <Box component="details">
                        <Typography component="summary" fontWeight={700} sx={{ cursor: 'pointer' }}>Student intake fields</Typography>
                        <Stack spacing={1.5} sx={{ mt: 1.5 }}>
                            {configuration.studentFields.map((field, index) => {
                                const existing = current.configuration.studentFields.some(({ key }) => key === field.key);
                                return <Stack key={index} gap={1.5} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                                    <TextField label="Field label" value={field.label} inputProps={{ maxLength: 32 }}
                                        onChange={(event) => updateField(index, { label: event.target.value })} />
                                    <TextField label="Field key" value={field.key} disabled={existing} inputProps={{ maxLength: 32 }}
                                        helperText="Use lowercase letters, numbers, and underscores. Published keys stay fixed."
                                        onChange={(event) => updateField(index, { key: event.target.value })} />
                                    <TextField select label="Field type" value={field.type} disabled={existing}
                                        onChange={(event) => updateField(index, { type: event.target.value as typeof field.type })}>
                                        <MenuItem value="text">Text</MenuItem><MenuItem value="number">Number</MenuItem><MenuItem value="checkbox">Checkbox</MenuItem>
                                    </TextField>
                                    <Stack direction="row" sx={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                                        <FormControlLabel label="Required on intake" control={<Checkbox checked={field.required}
                                            onChange={(_, required) => updateField(index, { required })} />} />
                                        <Button size="small" onClick={() => update({ studentFields: configuration.studentFields.filter((_, position) => position !== index) })}>Hide field</Button>
                                    </Stack>
                                </Stack>;
                            })}
                            <Box><Button size="small" disabled={fieldKeys.length >= 8} onClick={() => update({
                                studentFields: [...configuration.studentFields, { key: '', label: '', type: 'text', required: false }],
                            })}>Add intake field</Button></Box>
                        </Stack>
                    </Box>
                    <PortalSectionsEditor sections={configuration.sections} onChange={(sections) => update({ sections })} />
                    <Stack direction="row" gap={1}>
                        <Button type="submit" variant="contained" disabled={!draft || !colorsValid || !monogramValid || !labelsValid || !safeCopy || !fieldsValid || !sectionsValid}>Review design</Button>
                        <Button disabled={!draft} onClick={() => setDraft(null)}>Reset draft</Button>
                    </Stack>
                </Stack>
                <Stack spacing={1.5} sx={{ alignSelf: 'start', position: { lg: 'sticky' }, top: 130 }}>
                    <Typography variant="subtitle2" color="text.secondary">Design preview</Typography>
                    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, overflow: 'hidden', bgcolor: 'background.default' }}>
                        <Stack direction="row" alignItems="center" gap={1.5} sx={{ p: 1.75, bgcolor: 'background.paper' }}>
                            <Avatar variant="rounded" sx={{ width: 30, height: 30, bgcolor: palette.main, color: palette.contrastText, fontSize: 12 }}>
                                {appearance.monogram || '•'}
                            </Avatar>
                            <Typography fontWeight={700} noWrap>{configuration.title || 'Institution workspace'}</Typography>
                        </Stack>
                        <Box sx={{ display: 'grid', gridTemplateColumns: appearance.navigation === 'sidebar' ? 'auto minmax(0,1fr)' : '1fr' }}>
                            <Stack direction={appearance.navigation === 'sidebar' ? 'column' : 'row'} spacing={0.75}
                                sx={{ bgcolor: 'background.paper', px: 1.4, py: 1, maxWidth: '100%', overflow: 'hidden' }}>
                                <Typography variant="caption" fontWeight={700}>Dashboard</Typography>
                                <Typography variant="caption" noWrap>{configuration.labels.subjects}</Typography>
                            </Stack>
                            <Stack spacing={1.25} sx={{ p: 1.25, minWidth: 0 }}>
                                <Box sx={{ bgcolor: palette.dark, backgroundImage: portalBanner(appearance.banner), color: '#fff', borderRadius: 2, p: 1.5 }}>
                                    <Typography fontWeight={700}>Welcome back</Typography>
                                    {configuration.welcomeMessage && <Typography variant="caption" sx={{ overflowWrap: 'anywhere' }}>{configuration.welcomeMessage}</Typography>}
                                </Box>
                                {(appearance.homeLayout === 'tasks' ? ['Quick access', 'Overview'] : ['Overview', 'Quick access']).map((section) => (
                                    <Typography key={section} variant="caption" sx={{ p: 1, borderRadius: 1, bgcolor: 'background.paper' }}>{section}</Typography>
                                ))}
                            </Stack>
                        </Box>
                    </Box>
                </Stack>
            </Box>
        </CardContent>
    </Card>;
}
