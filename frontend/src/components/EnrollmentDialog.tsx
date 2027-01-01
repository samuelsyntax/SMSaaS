'use client';

import { FormEvent, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Alert, Autocomplete, Box, Button, Dialog, DialogActions, DialogContent,
    DialogTitle, MenuItem, Stack, TextField,
} from '@mui/material';
import { api } from '@/lib/api';
import { ClassEntity, Student } from '@/types';
import { useAuthStore } from '@/lib/store';

export function EnrollmentDialog({ student, onClose }: { student: Student; onClose: () => void }) {
    const queryClient = useQueryClient();
    const role = useAuthStore((state) => state.user?.role);
    const [search, setSearch] = useState('');
    const [classroom, setClassroom] = useState<ClassEntity | null>(null);
    const [yearId, setYearId] = useState('');
    const classes = useQuery<ClassEntity[]>({
        queryKey: ['enrollment-classes', student.schoolId, search],
        queryFn: async () => (await api.getClasses({ limit: 25, search: search.trim() || undefined })).data.data,
    });
    const years = useQuery<{ id: string; name: string; isCurrent: boolean; school: { name: string } }[]>({
        queryKey: ['enrollment-years', student.schoolId],
        queryFn: async () => (await api.getExamAcademicYears()).data,
    });
    const save = useMutation({
        mutationFn: () => api.enrollStudent({ studentId: student.id, classId: classroom!.id, academicYearId: yearId }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['students'] });
            void queryClient.invalidateQueries({ queryKey: ['classes'] });
            onClose();
        },
    });
    const error = isAxiosError(save.error) ? save.error.response?.data?.message : null;

    function submit(event: FormEvent) {
        event.preventDefault();
        if (classroom && yearId) save.mutate();
    }

    function close() {
        if (!save.isPending) onClose();
    }

    return (
        <Dialog open onClose={close} fullWidth maxWidth="xs" aria-labelledby="enroll-student-title">
            <Box component="form" onSubmit={submit}>
                <DialogTitle id="enroll-student-title">Enroll {student.user.firstName} {student.user.lastName}</DialogTitle>
                <DialogContent dividers>
                    <Stack spacing={2}>
                        {save.isError && <Alert severity="error">{Array.isArray(error) ? error.join('. ') : error || 'Enrollment could not be saved.'}</Alert>}
                        <Autocomplete
                            options={classes.data ?? []} value={classroom} onChange={(_, value) => setClassroom(value)}
                            onInputChange={(_, value, reason) => { if (reason === 'input' || reason === 'clear') setSearch(value); }}
                            filterOptions={(options) => options} getOptionLabel={(option) => option.name}
                            isOptionEqualToValue={(a, b) => a.id === b.id} loading={classes.isFetching}
                            renderInput={(params) => <TextField {...params} required label="Class" error={classes.isError} />}
                        />
                        <TextField select required label="Academic year" value={yearId} onChange={(event) => setYearId(event.target.value)}
                            error={years.isError} helperText={years.data?.length === 0 ? 'Set up an academic year first.' : undefined}>
                            <MenuItem value="" disabled>Choose a year</MenuItem>
                            {years.data?.map((year) => <MenuItem value={year.id} key={year.id}>
                                {role === 'SUPER_ADMIN' ? `${year.school.name} · ` : ''}{year.name}{year.isCurrent ? ' (current)' : ''}
                            </MenuItem>)}
                        </TextField>
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={close} disabled={save.isPending}>Cancel</Button>
                    <Button type="submit" variant="contained" disabled={save.isPending || !classroom || !yearId}>Enroll student</Button>
                </DialogActions>
            </Box>
        </Dialog>
    );
}
