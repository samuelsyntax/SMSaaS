'use client';

import { FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { isAxiosError } from 'axios';
import { api } from '@/lib/api';
import { Student } from '@/types';

export function GuardianDialog({ student, onClose, onCreated }: { student: Student; onClose: () => void; onCreated: () => void }) {
    const guardian = useMutation({ mutationFn: (details: Record<string, FormDataEntryValue>) => api.createGuardian(student.id, details), onSuccess: onCreated });
    const error = isAxiosError(guardian.error) ? guardian.error.response?.data?.message : undefined;

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        guardian.mutate(Object.fromEntries(new FormData(event.currentTarget)));
    }

    return <Dialog open fullWidth maxWidth="xs" onClose={guardian.isPending ? undefined : onClose}>
        <DialogTitle>Add guardian for {student.user.firstName} {student.user.lastName}</DialogTitle>
        <form onSubmit={submit}>
            <DialogContent>
                <Stack spacing={2} sx={{ pt: 0.5 }}>
                    {guardian.isError && <Alert severity="error">{Array.isArray(error) ? error.join('. ') : error || 'Could not create the guardian account.'}</Alert>}
                    <TextField label="First name" name="firstName" required inputProps={{ maxLength: 80 }} />
                    <TextField label="Last name" name="lastName" required inputProps={{ maxLength: 80 }} />
                    <TextField label="Relationship" name="relationship" placeholder="Guardian" required inputProps={{ maxLength: 40 }} />
                    <TextField label="Email address" name="email" type="email" required />
                    <TextField label="Initial password" name="password" type="password" autoComplete="new-password" required inputProps={{ minLength: 8, maxLength: 64 }} />
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={guardian.isPending}>Cancel</Button>
                <Button type="submit" variant="contained" disabled={guardian.isPending}>Create guardian account</Button>
            </DialogActions>
        </form>
    </Dialog>;
}
