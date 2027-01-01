'use client';

import { Box, Button, Divider, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { PortalSection } from '@/lib/portal';

const audiences = { everyone: 'Everyone', students: 'Students', guardians: 'Guardians', staff: 'Teaching staff', admins: 'Administrators' };
const related = { none: 'None', attendance: 'Attendance', grades: 'Grades', payments: 'Fees & payments', courseRegistration: 'Course registration' };
const makeKey = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export function PortalSectionsEditor({ sections, onChange }: { sections: PortalSection[]; onChange: (sections: PortalSection[]) => void }) {
    function update(key: string, changes: Partial<PortalSection>) {
        onChange(sections.map((section) => section.key === key ? { ...section, ...changes } : section));
    }

    function move(index: number, direction: -1 | 1) {
        const reordered = sections.slice();
        [reordered[index], reordered[index + direction]] = [reordered[index + direction], reordered[index]];
        onChange(reordered);
    }

    return <Box component="details">
        <Typography component="summary" fontWeight={700} sx={{ cursor: 'pointer' }}>Custom sections</Typography>
        <Stack spacing={2} sx={{ mt: 1.5 }}>
            <Typography variant="body2" color="text.secondary">Add an information page or checklist to the navigation. Choose who can see each section.</Typography>
            {sections.map((section, index) => <Stack component="fieldset" key={section.key} spacing={1.5}
                sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5, minWidth: 0 }}>
                <Typography component="legend" fontWeight={700}>{section.title || 'New section'}</Typography>
                <TextField label="Section title" value={section.title} inputProps={{ maxLength: 48 }}
                    onChange={(event) => update(section.key, { title: event.target.value })} />
                <TextField label="Section instructions" multiline minRows={2} value={section.description} inputProps={{ maxLength: 500 }}
                    onChange={(event) => update(section.key, { description: event.target.value.replace(/[\r\n]+/g, ' ') })} />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                    <TextField fullWidth select label="Visible to" value={section.audience}
                        onChange={(event) => update(section.key, { audience: event.target.value as PortalSection['audience'] })}>
                        {Object.entries(audiences).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
                    </TextField>
                    <TextField fullWidth select label="Related module" value={section.relatedModule}
                        onChange={(event) => update(section.key, { relatedModule: event.target.value as PortalSection['relatedModule'] })}>
                        {Object.entries(related).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
                    </TextField>
                </Stack>
                {section.tasks.map((task) => <Stack direction="row" key={task.key} alignItems="center" gap={1}>
                    <TextField fullWidth label="Checklist item" value={task.title} inputProps={{ maxLength: 120 }}
                        onChange={(event) => update(section.key, { tasks: section.tasks.map((item) => item.key === task.key ? { ...item, title: event.target.value } : item) })} />
                    <Button onClick={() => update(section.key, { tasks: section.tasks.filter((item) => item.key !== task.key) })}>Remove item</Button>
                </Stack>)}
                <Box><Button size="small" disabled={section.tasks.length >= 8} onClick={() => update(section.key, {
                    tasks: [...section.tasks, { key: makeKey('task'), title: '' }],
                })}>Add checklist item</Button></Box>
                <Divider />
                <Stack direction="row" gap={0.5} flexWrap="wrap">
                    <Button size="small" disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
                    <Button size="small" disabled={index === sections.length - 1} onClick={() => move(index, 1)}>Move down</Button>
                    <Button size="small" color="error" onClick={() => onChange(sections.filter(({ key }) => key !== section.key))}>Remove section</Button>
                </Stack>
            </Stack>)}
            <Box><Button variant="outlined" size="small" disabled={sections.length >= 8} onClick={() => onChange([
                ...sections, { key: makeKey('section'), title: '', description: '', audience: 'everyone', relatedModule: 'none', tasks: [] },
            ])}>Add section</Button></Box>
        </Stack>
    </Box>;
}
