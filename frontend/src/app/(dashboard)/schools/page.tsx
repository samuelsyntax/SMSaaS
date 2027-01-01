'use client';

import { FormEvent, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent,
    DialogTitle, MenuItem, Pagination, Skeleton, Stack, TextField, Typography,
} from '@mui/material';
import { Add, Apartment, EditOutlined, Search } from '@mui/icons-material';
import { api } from '@/lib/api';
import { School } from '@/types';

const pageSize = 12;
const emptyIdentity = { name: '', code: '', country: '', city: '', email: '', phone: '', address: '' };
const emptySetup = {
    adminFirstName: '', adminLastName: '', adminEmail: '', adminPassword: '',
    academicYearName: '', academicYearStart: '', academicYearEnd: '', termType: 'SEMESTER',
};
const identityFields = [
    ['name', 'School Name'], ['code', 'School Code'], ['country', 'Country'],
    ['city', 'City'], ['email', 'School email'], ['phone', 'Phone'], ['address', 'Address'],
] as const;

export default function SchoolsPage() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<School | null>(null);
    const [identity, setIdentity] = useState(emptyIdentity);
    const [setup, setSetup] = useState(emptySetup);
    const [created, setCreated] = useState<{ name: string; email: string } | null>(null);
    const [archiving, setArchiving] = useState<School | null>(null);

    const schools = useQuery<{ data: School[]; meta: { total: number; totalPages: number } }>({
        queryKey: ['schools', page, filter],
        queryFn: async () => (await api.getSchools({ page, limit: pageSize, search: filter || undefined })).data,
    });

    const save = useMutation({
        mutationFn: async () => {
            const payload = {
                ...identity,
                email: identity.email.trim() || null,
            };
            if (editing) {
                await api.updateSchool(editing.id, payload);
            } else {
                await api.provisionSchool({ ...payload, ...setup });
            }
        },
        onSuccess: () => {
            if (!editing) {
                setCreated({ name: identity.name, email: setup.adminEmail.toLowerCase() });
                setPage(1);
                setSearch('');
                setFilter('');
            }
            setDialogOpen(false);
            setSetup(emptySetup);
            void queryClient.invalidateQueries({ queryKey: ['schools'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        },
    });

    const archive = useMutation({
        mutationFn: (schoolId: string) => api.deleteSchool(schoolId),
        onSuccess: () => {
            setArchiving(null);
            if (page > 1 && schools.data?.data.length === 1) setPage(page - 1);
            void queryClient.invalidateQueries({ queryKey: ['schools'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        },
    });

    function openDialog(school: School | null = null) {
        setEditing(school);
        setIdentity(school ? {
            name: school.name, code: school.code, country: school.country ?? '',
            city: school.city ?? '', email: school.email ?? '', phone: school.phone ?? '', address: school.address ?? '',
        } : emptyIdentity);
        setSetup(emptySetup);
        save.reset();
        setDialogOpen(true);
    }

    function closeDialog() {
        if (save.isPending) return;
        setDialogOpen(false);
        setSetup(emptySetup);
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        save.mutate();
    }

    const validationMessage = isAxiosError(save.error) ? save.error.response?.data?.message : null;
    const errorMessage = Array.isArray(validationMessage) ? validationMessage.join('. ') : validationMessage;

    return (
        <Stack spacing={3}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-end' }} gap={2}>
                <Box>
                    <Typography component="h1" variant="h4">Schools</Typography>
                    <Typography color="text.secondary" sx={{ mt: 0.75 }}>Create and manage institution portals.</Typography>
                </Box>
                <Button variant="contained" size="large" startIcon={<Add />} onClick={() => openDialog()}>
                    Add School
                </Button>
            </Stack>

            {created && <Alert onClose={() => setCreated(null)} severity="success">
                {created.name} is ready. Its administrator can sign in with {created.email}.
            </Alert>}

            <Stack component="form" direction="row" gap={1} onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setFilter(search.trim());
            }}>
                <TextField size="small" label="Search schools" value={search}
                    onChange={(event) => setSearch(event.target.value)} sx={{ width: { xs: '100%', sm: 320 } }} />
                <Button type="submit" variant="outlined" startIcon={<Search />}>Search</Button>
            </Stack>

            {schools.isError && <Alert severity="error" action={<Button color="inherit" onClick={() => schools.refetch()}>Retry</Button>}>
                Schools could not be loaded.
            </Alert>}
            {!schools.isLoading && !schools.isError && schools.data?.data.length === 0 && (
                <Card><CardContent>
                    <Typography variant="h6">{filter ? 'No matching schools' : 'No schools yet'}</Typography>
                    <Typography color="text.secondary">{filter ? 'Try a school name, code or city.' : 'Add a school to create its workspace.'}</Typography>
                </CardContent></Card>
            )}

            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' } }}>
                {schools.isLoading && [1, 2, 3].map((item) => <Skeleton key={item} variant="rounded" height={176} />)}
                {schools.data?.data.map((school) => (
                    <Card key={school.id} component="article">
                        <CardContent>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                                <Box sx={{ display: 'grid', placeItems: 'center', width: 42, height: 42, borderRadius: 2, bgcolor: 'primary.light', color: 'primary.main' }}><Apartment /></Box>
                                <Chip size="small" label={school.isActive ? 'Active' : 'Inactive'} color={school.isActive ? 'success' : 'default'} variant="outlined" />
                            </Stack>
                            <Typography component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>{school.name}</Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                {[school.code, school.city, school.country].filter(Boolean).join(' · ')}
                            </Typography>
                            <Button size="small" startIcon={<EditOutlined />} onClick={() => openDialog(school)}>Edit School</Button>
                            <Button size="small" color="inherit" onClick={() => { archive.reset(); setArchiving(school); }}>Archive</Button>
                        </CardContent>
                    </Card>
                ))}
            </Box>
            {(schools.data?.meta.totalPages ?? 0) > 1 && (
                <Pagination color="primary" count={schools.data!.meta.totalPages} page={page} onChange={(_, nextPage) => setPage(nextPage)} />
            )}

            <Dialog open={!!archiving} onClose={() => { if (!archive.isPending) setArchiving(null); }} aria-labelledby="archive-school-title">
                <DialogTitle id="archive-school-title">Archive {archiving?.name}?</DialogTitle>
                <DialogContent>
                    <Typography>Members will lose access to this portal. Its records will be retained.</Typography>
                    {archive.isError && <Alert sx={{ mt: 2 }} severity="error">The portal could not be archived. Try again.</Alert>}
                </DialogContent>
                <DialogActions>
                    <Button disabled={archive.isPending} onClick={() => setArchiving(null)}>Cancel</Button>
                    <Button color="error" disabled={archive.isPending}
                        onClick={() => { if (archiving) archive.mutate(archiving.id); }}>Archive portal</Button>
                </DialogActions>
            </Dialog>

            <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="sm" aria-labelledby="school-form-title">
                <Box component="form" onSubmit={submit}>
                    <DialogTitle id="school-form-title">{editing ? 'Edit School' : 'Add New School'}</DialogTitle>
                    <DialogContent dividers>
                        <Stack spacing={2.5}>
                            {save.isError && <Alert severity="error">{errorMessage || 'The school could not be saved. Try again.'}</Alert>}
                            <Typography component="h2" variant="subtitle1" fontWeight={700}>Institution details</Typography>
                            <Box sx={formGrid}>
                                {identityFields.map(([key, label]) => (
                                    <TextField key={key} label={label} value={identity[key]} onChange={(event) => setIdentity({ ...identity, [key]: event.target.value })}
                                        type={key === 'email' ? 'email' : 'text'} size="small" required={key === 'name' || key === 'code' || key === 'country'}
                                        helperText={key === 'code' ? 'Letters, numbers and hyphens' : undefined} />
                                ))}
                            </Box>
                            {!editing && <>
                                <Typography component="h2" variant="subtitle1" fontWeight={700}>First administrator</Typography>
                                <Box sx={formGrid}>
                                    <TextField size="small" required label="First name" value={setup.adminFirstName} onChange={(event) => setSetup({ ...setup, adminFirstName: event.target.value })} />
                                    <TextField size="small" required label="Last name" value={setup.adminLastName} onChange={(event) => setSetup({ ...setup, adminLastName: event.target.value })} />
                                    <TextField size="small" required type="email" label="Administrator email" value={setup.adminEmail} onChange={(event) => setSetup({ ...setup, adminEmail: event.target.value })} />
                                    <TextField size="small" required type="password" label="Initial password" autoComplete="new-password"
                                        inputProps={{ minLength: 12, maxLength: 72 }} helperText="At least 12 characters" value={setup.adminPassword}
                                        onChange={(event) => setSetup({ ...setup, adminPassword: event.target.value })} />
                                </Box>
                                <Typography component="h2" variant="subtitle1" fontWeight={700}>Academic calendar</Typography>
                                <Box sx={formGrid}>
                                    <TextField size="small" required label="Academic year name" placeholder="2027–2028" value={setup.academicYearName} onChange={(event) => setSetup({ ...setup, academicYearName: event.target.value })} />
                                    <TextField select size="small" label="Term format" value={setup.termType} onChange={(event) => setSetup({ ...setup, termType: event.target.value })}>
                                        <MenuItem value="SEMESTER">Semesters (2)</MenuItem>
                                        <MenuItem value="TRIMESTER">Trimesters (3)</MenuItem>
                                        <MenuItem value="QUARTER">Quarters (4)</MenuItem>
                                    </TextField>
                                    <TextField size="small" required type="date" label="Year starts" InputLabelProps={{ shrink: true }}
                                        value={setup.academicYearStart} onChange={(event) => setSetup({ ...setup, academicYearStart: event.target.value })} />
                                    <TextField size="small" required type="date" label="Year ends" InputLabelProps={{ shrink: true }} inputProps={{ min: setup.academicYearStart }}
                                        value={setup.academicYearEnd} onChange={(event) => setSetup({ ...setup, academicYearEnd: event.target.value })} />
                                </Box>
                                <Typography variant="body2" color="text.secondary">The portal divides these dates evenly into terms.</Typography>
                            </>}
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, py: 2 }}>
                        <Button onClick={closeDialog} disabled={save.isPending}>Cancel</Button>
                        <Button type="submit" variant="contained" disabled={save.isPending}>
                            {save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create portal'}
                        </Button>
                    </DialogActions>
                </Box>
            </Dialog>
        </Stack>
    );
}

const formGrid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } };
