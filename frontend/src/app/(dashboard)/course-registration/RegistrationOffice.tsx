'use client';

import { FormEvent, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Alert, Autocomplete, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
    FormControlLabel, MenuItem, Pagination, Stack, Switch, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import { api } from '@/lib/api';
import { Catalog, QueueItem, RegistrationStatus, registrationKeys, registrations, termLabel } from '@/lib/course-registration';
import { useAuthStore } from '@/lib/store';

interface Option { id: string; label: string }
type Picker = 'student' | 'reviewer' | 'course';
type OfficeAction = { request: () => Promise<unknown>; message: string };

const statusLabels = { SUBMITTED: 'Awaiting review', APPROVED: 'Approved', RETURNED: 'Returned' } as const;

function failure(error: unknown) {
    const message = isAxiosError(error) ? error.response?.data?.message : null;
    return Array.isArray(message) ? message.join('. ') : message || 'The request could not be completed.';
}

function DirectoryPicker({ kind, value, onChange }: { kind: Picker; value: Option | null; onChange: (value: Option | null) => void }) {
    const userId = useAuthStore((state) => state.user?.id);
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const label = { student: 'Student', reviewer: 'Lecturer', course: 'Course' }[kind];
    const options = useQuery<Option[]>({
        queryKey: [...registrationKeys.all, 'lookup', userId, kind, search],
        enabled: open,
        queryFn: async () => {
            const params = { search: search.trim() || undefined, limit: 25 };
            if (kind === 'course') {
                const rows: { id: string; code: string; name: string }[] = (await api.getSubjects(params)).data.data;
                return rows.map((row) => ({ id: row.id, label: `${row.code} · ${row.name}` }));
            }
            type Person = { id: string; studentId?: string; employeeId?: string; user: { id: string; firstName: string; lastName: string } };
            const rows: Person[] = (await (kind === 'student' ? api.getStudents(params) : api.getTeachers(params))).data.data;
            return rows.map((row) => ({
                id: kind === 'student' ? row.id : row.user.id,
                label: `${row.user.firstName} ${row.user.lastName} · ${row.studentId ?? row.employeeId}`,
            }));
        },
    });

    return <Autocomplete options={options.data ?? []} value={value} onChange={(_, option) => onChange(option)}
        onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
        onInputChange={(_, text, reason) => { if (reason === 'input' || reason === 'clear') setSearch(text); }}
        getOptionLabel={(option) => option.label} isOptionEqualToValue={(left, right) => left.id === right.id}
        loading={options.isFetching} filterOptions={(items) => items}
        renderInput={(params) => <TextField {...params} label={label} size="small" error={options.isError}
            helperText={options.isError ? 'The directory could not be loaded.' : undefined} />} />;
}

const controlGrid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))' } };

function RegistrationSetup({ catalog, termId, departmentId }: {
    catalog: Catalog; termId: string; departmentId: string;
}) {
    const client = useQueryClient();
    const [notice, setNotice] = useState('');
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [student, setStudent] = useState<Option | null>(null);
    const [reviewer, setReviewer] = useState<Option | null>(null);
    const [course, setCourse] = useState<Option | null>(null);
    const [credits, setCredits] = useState('' + catalog.policy.registrationMaxCredits);
    const [requiresPayment, setRequiresPayment] = useState(catalog.policy.registrationRequiresPayment);
    const term = catalog.terms.find((item) => item.id === termId);
    const department = catalog.departments.find((item) => item.id === departmentId);
    const offerings = useQuery({
        queryKey: [...registrationKeys.all, 'offerings', departmentId, termId],
        queryFn: () => registrations.offerings(departmentId, termId),
        enabled: !!departmentId && !!termId,
    });
    const reviewers = useQuery({
        queryKey: [...registrationKeys.all, 'reviewers', departmentId],
        queryFn: () => registrations.reviewers(departmentId),
        enabled: !!departmentId,
    });
    const save = useMutation({
        mutationFn: ({ request }: OfficeAction) => request(),
        onSuccess: (_, action) => { setNotice(action.message); void client.invalidateQueries({ queryKey: registrationKeys.all }); },
    });
    function perform(request: OfficeAction['request'], message: string) {
        setNotice('');
        save.mutate({ request, message });
    }
    const busy = save.isPending;

    return (
        <Stack spacing={2.5}>
            {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
            {save.isError && <Alert severity="error">{failure(save.error)}</Alert>}
            <Box sx={controlGrid}>
                <Card>
                    <CardContent>
                        <Stack component="form" spacing={2} onSubmit={(event: FormEvent) => {
                            event.preventDefault();
                            perform(async () => {
                                await registrations.department({ name: name.trim(), code: code.trim() });
                                setName('');
                                setCode('');
                            }, 'Department added.');
                        }}>
                            <Typography component="h2" variant="h6">Add a department</Typography>
                            <TextField size="small" label="Department name" required value={name} inputProps={{ maxLength: 100 }} onChange={(e) => setName(e.target.value)} />
                            <TextField size="small" label="Department code" required value={code} inputProps={{ minLength: 2, maxLength: 16 }} onChange={(e) => setCode(e.target.value)} />
                            <Box><Button type="submit" variant="contained" disabled={busy}>Add department</Button></Box>
                        </Stack>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent>
                        <Stack spacing={2} component="form" onSubmit={(event: FormEvent) => {
                            event.preventDefault();
                            perform(() => registrations.policy(Number(credits), requiresPayment), 'Registration policy saved.');
                        }}>
                            <Typography component="h2" variant="h6">Institution policy</Typography>
                            <TextField size="small" label="Credit limit" type="number" required inputProps={{ min: 1, max: 99 }} value={credits} onChange={(e) => setCredits(e.target.value)} />
                            <FormControlLabel label="Require full payment of term invoices" control={<Switch checked={requiresPayment} onChange={(_, value) => setRequiresPayment(value)} />} />
                            <Box><Button type="submit" variant="contained" disabled={busy}>Save policy</Button></Box>
                        </Stack>
                    </CardContent>
                </Card>
            </Box>
            {term && <Card><CardContent><Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" gap={1}>
                <Box>
                    <Typography component="h2" variant="h6">Registration window</Typography>
                    <Typography color="text.secondary">{termLabel(term)} · {term.registrationOpen ? 'Open' : 'Closed'}</Typography>
                </Box>
                <Box><Button variant="outlined" disabled={busy} onClick={() => perform(
                    () => registrations.window(term.id, !term.registrationOpen),
                    term.registrationOpen ? 'Registration closed.' : 'Registration opened.',
                )}>{term.registrationOpen ? 'Close registration' : 'Open registration'}</Button></Box>
            </Stack></CardContent></Card>}
            {department && <Box sx={controlGrid}>
                <Card><CardContent><Stack spacing={2}>
                    <Typography component="h2" variant="h6">{department.code} students and reviewers</Typography>
                    <DirectoryPicker kind="student" value={student} onChange={setStudent} />
                    <Box><Button variant="outlined" disabled={busy || !student} onClick={() => {
                        if (student) perform(async () => { await registrations.assignStudent(department.id, student.id); setStudent(null); }, 'Student assigned.');
                    }}>Assign student</Button></Box>
                    <DirectoryPicker kind="reviewer" value={reviewer} onChange={setReviewer} />
                    <Box><Button variant="outlined" disabled={busy || !reviewer} onClick={() => {
                        if (reviewer) perform(async () => { await registrations.assignReviewer(department.id, reviewer.id); setReviewer(null); }, 'Reviewer assigned.');
                    }}>Assign reviewer</Button></Box>
                    {(reviewers.data ?? []).map(({ user }) => <Stack key={user.id} direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                        <Typography variant="body2">{user.firstName} {user.lastName}</Typography>
                        <Button size="small" disabled={busy} onClick={() => perform(() => registrations.removeReviewer(department.id, user.id), 'Reviewer removed.')}>Remove</Button>
                    </Stack>)}
                </Stack></CardContent></Card>
                <Card><CardContent><Stack spacing={2}>
                    <Typography component="h2" variant="h6">{department.code} course offerings</Typography>
                    <DirectoryPicker kind="course" value={course} onChange={setCourse} />
                    <Box><Button variant="outlined" disabled={busy || !course || !termId} onClick={() => {
                        if (course) perform(async () => {
                            await registrations.addOffering({ departmentId: department.id, termId, subjectId: course.id });
                            setCourse(null);
                        }, 'Course offering added.');
                    }}>Offer course</Button></Box>
                    {(offerings.data ?? []).map(({ id, subject, credits: units }) => <Typography key={id} variant="body2">
                        {subject.code} · {subject.name} · {units} credits
                    </Typography>)}
                    {offerings.isError && <Alert severity="error">Could not load offerings.</Alert>}
                </Stack></CardContent></Card>
            </Box>}
        </Stack>
    );
}

function ReviewQueue({ termId, departmentId }: { termId: string; departmentId: string }) {
    const client = useQueryClient();
    const userId = useAuthStore((state) => state.user?.id);
    const [status, setStatus] = useState<RegistrationStatus>('SUBMITTED');
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<QueueItem | null>(null);
    const [comment, setComment] = useState('');
    const [notice, setNotice] = useState('');
    const params = { page, termId: termId || undefined, departmentId: departmentId || undefined, status };
    const queue = useQuery({ queryKey: [...registrationKeys.all, 'queue', userId, params], queryFn: () => registrations.queue(params) });
    const review = useMutation({
        mutationFn: (decision: 'APPROVED' | 'RETURNED') => {
            if (!selected) throw new Error('Choose a registration to review');
            return registrations.review(selected.id, { decision, version: selected.version, comment });
        },
        onSuccess: (_, decision) => {
            setNotice(decision === 'APPROVED' ? 'Registration approved.' : 'Registration returned to the student.');
            setSelected(null);
            setPage(1);
            void client.invalidateQueries({ queryKey: registrationKeys.all });
        },
    });
    return (
        <Stack spacing={2.5}>
            <TextField select size="small" label="Review status" value={status} onChange={(event) => { setStatus(event.target.value as RegistrationStatus); setPage(1); }}
                sx={{ width: { xs: '100%', sm: 240 } }}>
                {(Object.keys(statusLabels) as RegistrationStatus[]).map((value) => <MenuItem key={value} value={value}>{statusLabels[value]}</MenuItem>)}
            </TextField>
            {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
            {queue.isLoading && <Typography role="status">Loading submissions…</Typography>}
            {queue.isError && <Alert severity="error" action={<Button onClick={() => queue.refetch()}>Retry</Button>}>Could not load registrations.</Alert>}
            {queue.data?.data.length === 0 && <Card><CardContent><Typography color="text.secondary">No registrations match these filters.</Typography></CardContent></Card>}
            {queue.data?.data.map((row) => <Card key={row.id}><CardContent>
                <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1.5}>
                    <Box>
                        <Typography component="h2" variant="h6">{row.student.user.firstName} {row.student.user.lastName}</Typography>
                        <Typography color="text.secondary" variant="body2">{row.student.studentId} · {row.department.code} · {termLabel(row.term)}</Typography>
                        <Typography variant="body2" sx={{ mt: 1 }}>{row.courses.map(({ offering }) => offering.subject.code).join(', ')}</Typography>
                        {row.comment && <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>{row.comment}</Typography>}
                    </Box>
                    {row.status === 'SUBMITTED' ? <Box><Button variant="outlined" onClick={() => {
                        review.reset(); setNotice(''); setComment(''); setSelected(row);
                    }}>Review</Button></Box> : <Chip label={statusLabels[row.status]} color={row.status === 'APPROVED' ? 'success' : 'warning'} />}
                </Stack>
            </CardContent></Card>)}
            {(queue.data?.meta.totalPages ?? 0) > 1 && <Pagination count={queue.data?.meta.totalPages} page={page} onChange={(_, value) => setPage(value)} />}
            <Dialog open={!!selected} onClose={() => { if (!review.isPending) setSelected(null); }} fullWidth maxWidth="xs">
                <DialogTitle>Review registration</DialogTitle>
                <DialogContent dividers>
                    <Stack spacing={2}>
                        {review.isError && <Alert severity="error">{failure(review.error)}</Alert>}
                        <Typography>{selected?.student.user.firstName} {selected?.student.user.lastName}</Typography>
                        {selected?.courses.map(({ offering }) => <Typography key={offering.id} variant="body2">
                            {offering.subject.code} · {offering.subject.name} · {offering.credits} credits
                        </Typography>)}
                        <TextField label="Review comment" multiline minRows={2} inputProps={{ maxLength: 500 }}
                            helperText="Add a comment when returning the registration for corrections." value={comment} onChange={(event) => setComment(event.target.value)} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ flexWrap: 'wrap' }}>
                    <Button disabled={review.isPending} onClick={() => setSelected(null)}>Cancel</Button>
                    <Button disabled={review.isPending || !comment.trim()} onClick={() => review.mutate('RETURNED')}>Return</Button>
                    <Button variant="contained" disabled={review.isPending} onClick={() => review.mutate('APPROVED')}>Approve</Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
}

export function RegistrationOffice({ isAdmin }: { isAdmin: boolean }) {
    const userId = useAuthStore((state) => state.user?.id);
    const [section, setSection] = useState(isAdmin ? 'setup' : 'review');
    const [selectedTerm, setTerm] = useState<string | null>(null);
    const [selectedDepartment, setDepartment] = useState<string | null>(null);
    const catalog = useQuery({ queryKey: registrationKeys.catalog(userId), queryFn: registrations.catalog });
    if (!catalog.data) return catalog.isError ? <Alert severity="error">Could not load course registration.</Alert> :
        <Typography role="status">Loading registration…</Typography>;

    const { terms, departments } = catalog.data;
    const termId = selectedTerm ?? (terms.find((term) => term.academicYear.isCurrent && term.registrationOpen) ?? terms[0])?.id ?? '';
    const departmentId = selectedDepartment ?? (section === 'setup' ? departments[0]?.id : undefined) ?? '';
    return (
        <Stack spacing={2.5}>
            {isAdmin && <Tabs value={section} onChange={(_, value) => setSection(value)} aria-label="Registration office">
                <Tab value="setup" label="Set up" />
                <Tab value="review" label="Review queue" />
            </Tabs>}
            <Box sx={controlGrid}>
                <TextField select label="Academic term" size="small" value={termId} onChange={(event) => setTerm(event.target.value)}>
                    <MenuItem value="">All terms</MenuItem>
                    {terms.map((term) => <MenuItem value={term.id} key={term.id}>{termLabel(term)}</MenuItem>)}
                </TextField>
                <TextField select label="Department" size="small" value={departmentId} onChange={(event) => setDepartment(event.target.value)}>
                    <MenuItem value="">All departments</MenuItem>
                    {departments.map((department) => <MenuItem value={department.id} key={department.id}>{department.code} · {department.name}</MenuItem>)}
                </TextField>
            </Box>
            {section === 'setup' && isAdmin
                ? <RegistrationSetup key={`${departmentId}:${termId}`} catalog={catalog.data} termId={termId} departmentId={departmentId} />
                : <ReviewQueue key={`${departmentId}:${termId}`} termId={termId} departmentId={departmentId} />}
        </Stack>
    );
}
