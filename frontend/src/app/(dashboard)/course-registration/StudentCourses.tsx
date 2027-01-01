'use client';

import { useState } from 'react';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, Divider, FormControlLabel, GlobalStyles, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { registrationKeys, registrations, termLabel } from '@/lib/course-registration';
import { useAuthStore } from '@/lib/store';

const statuses = { SUBMITTED: 'Awaiting review', RETURNED: 'Returned for changes', APPROVED: 'Approved' } as const;
const approvalDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function StudentCourses() {
    const client = useQueryClient();
    const userId = useAuthStore((state) => state.user?.id);
    const [termId, setTermId] = useState('');
    const [draft, setDraft] = useState<{ key: string; ids: string[] }>();
    const mine = useQuery({ queryKey: [...registrationKeys.all, 'mine', userId, termId], queryFn: () => registrations.mine(termId) });
    const submit = useMutation({
        mutationFn: registrations.submit,
        onSuccess: () => {
            setDraft(undefined);
            void client.invalidateQueries({ queryKey: registrationKeys.all });
        },
        onError: (error) => {
            if (isAxiosError(error) && error.response?.status === 409) void client.invalidateQueries({ queryKey: registrationKeys.all });
        },
    });

    if (mine.isLoading) return <Typography role="status">Loading registration…</Typography>;
    if (!mine.data) return <Alert severity="error" action={<Button onClick={() => mine.refetch()}>Retry</Button>}>Could not load course registration.</Alert>;

    const { term, terms, student, offerings, registration, billing, enrolled, policy } = mine.data;
    const key = `${term?.id ?? ''}:${registration?.version ?? 0}`;
    const editable = Boolean(term?.registrationOpen && student.department && enrolled && billing?.eligible) &&
        (!registration || registration.status === 'RETURNED');
    const listed = registration && registration.status !== 'RETURNED' ? registration.courses.map(({ offering }) => offering) : offerings;
    const initial = registration?.courses.map(({ offeringId }) => offeringId).filter((id) => listed.some((offering) => offering.id === id)) ?? [];
    const selected = draft?.key === key ? draft.ids : initial;
    const credits = listed.reduce((sum, offering) => sum + (selected.includes(offering.id) ? offering.credits : 0), 0);
    const error = isAxiosError(submit.error) ? submit.error.response?.data?.message : null;
    const hiddenOnPrint = { '@media print': { display: 'none' } };
    const printedName = registration?.status === 'APPROVED';

    return (
        <Stack spacing={2.5}>
            {printedName && <GlobalStyles styles={{ '@media print': {
                'header, nav, .MuiDrawer-root': { display: 'none !important' },
                main: { margin: 0, padding: '0 !important', width: '100% !important' },
            } }} />}
            <TextField select label="Academic term" value={term?.id ?? ''} disabled={!terms.length}
                onChange={(event) => { setTermId(event.target.value); submit.reset(); setDraft(undefined); }}
                sx={{ width: { xs: '100%', sm: 360 }, ...hiddenOnPrint }}>
                {terms.map((item) => <MenuItem key={item.id} value={item.id}>{termLabel(item)}</MenuItem>)}
            </TextField>
            {!term && <Alert severity="info">Your institution has not set up any academic terms.</Alert>}
            {term && !term.registrationOpen && <Alert severity="info" sx={hiddenOnPrint}>Registration is closed for this term.</Alert>}
            {!student.department && <Alert severity="info">Ask your institution to assign you to a department.</Alert>}
            {term && !enrolled && <Alert severity="info">An active enrollment for this academic year is required.</Alert>}
            {billing && !billing.eligible && <Alert severity="warning"
                action={<Button component={Link} href="/payments" color="inherit" size="small">View invoices</Button>}>{billing.reason}</Alert>}
            {registration?.comment && <Alert severity={registration.status === 'RETURNED' ? 'warning' : 'info'}>{registration.comment}</Alert>}
            {submit.isError && <Alert severity="error">{Array.isArray(error) ? error.join('. ') : error || 'Course registration could not be submitted.'}</Alert>}
            <Card component="section">
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack spacing={2}>
                        <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between" flexWrap="wrap">
                            <Box>
                                <Typography variant="h6" component="h2">{(editable ? student.department : registration?.department ?? student.department)?.name ?? 'Course selection'}</Typography>
                                {term && <Typography color="text.secondary">{termLabel(term)}</Typography>}
                                {printedName && <Typography variant="body2" sx={{ mt: 0.75 }}>
                                    {student.user.firstName} {student.user.lastName} · {student.studentId}
                                    {registration.reviewedAt && ` · Approved ${approvalDate.format(new Date(registration.reviewedAt))}`}
                                </Typography>}
                            </Box>
                            {registration && <Chip label={statuses[registration.status]} color={printedName ? 'success' : 'default'} />}
                        </Stack>
                        <Divider />
                        {!listed.length && <Typography color="text.secondary">No courses are available for this department and term.</Typography>}
                        {listed.map((offering) => <Stack key={offering.id} direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                            {editable ? <FormControlLabel label={`${offering.subject.code} · ${offering.subject.name}`}
                                control={<Checkbox checked={selected.includes(offering.id)} onChange={(_, checked) => setDraft({
                                    key, ids: checked ? [...selected, offering.id] : selected.filter((id) => id !== offering.id),
                                })} />} /> :
                                <Typography>{offering.subject.code} · {offering.subject.name}</Typography>}
                            <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>{offering.credits} credits</Typography>
                        </Stack>)}
                        {!!listed.length && <Typography fontWeight={650}>
                            {credits} credits {editable && `of ${policy.registrationMaxCredits}`}
                        </Typography>}
                        {editable && credits > policy.registrationMaxCredits && <Alert severity="warning">Remove a course to meet the credit limit.</Alert>}
                        {editable && term && <Box><Button variant="contained"
                            disabled={!selected.length || credits > policy.registrationMaxCredits || submit.isPending}
                            onClick={() => submit.mutate({ termId: term.id, offeringIds: selected, version: registration?.version ?? 0 })}>
                            {submit.isPending ? 'Submitting…' : 'Submit for approval'}
                        </Button></Box>}
                        {printedName && <Box sx={hiddenOnPrint}><Button variant="outlined" onClick={() => window.print()}>Print approved registration</Button></Box>}
                    </Stack>
                </CardContent>
            </Card>
        </Stack>
    );
}
