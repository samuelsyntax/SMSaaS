'use client';

import { FormEvent, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Alert, Autocomplete, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent,
    DialogTitle, MenuItem, Pagination, Stack, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { Add, ReceiptLongOutlined } from '@mui/icons-material';
import { api } from '@/lib/api';
import { usePortal } from '@/lib/portal';
import { useAuthStore } from '@/lib/store';
import { Student } from '@/types';
import { registrationKeys, registrations, termLabel } from '@/lib/course-registration';

type Invoice = {
    id: string;
    invoiceNumber: string;
    student: Student;
    dueDate: string;
    registrationTerm?: { name: string; academicYear: { name: string } } | null;
    status: 'PAID' | 'PARTIAL' | 'OVERDUE' | 'PENDING' | 'CANCELLED';
    totalAmount: string;
    paidAmount: string;
    balanceAmount: string;
};

const methods = [
    ['CASH', 'Cash'], ['BANK_TRANSFER', 'Bank transfer'], ['CARD', 'Card'],
    ['CHEQUE', 'Cheque'], ['ONLINE', 'Online payment'],
];
const statusColor = { PAID: 'success', PARTIAL: 'warning', OVERDUE: 'error', PENDING: 'default', CANCELLED: 'default' } as const;
const amountFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function studentName(student: Student) {
    return `${student.user.firstName} ${student.user.lastName}`;
}

export default function PaymentsPage() {
    const { configuration } = usePortal();
    const user = useAuthStore((state) => state.user);
    const queryClient = useQueryClient();
    const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'SCHOOL_ADMIN';
    const [page, setPage] = useState(1);
    const [creating, setCreating] = useState(false);
    const [paying, setPaying] = useState<Invoice | null>(null);
    const [student, setStudent] = useState<Student | null>(null);
    const [search, setSearch] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [registrationTermId, setRegistrationTermId] = useState('');
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('CASH');
    const [reference, setReference] = useState('');
    const [message, setMessage] = useState('');

    const invoices = useQuery<{ data: Invoice[]; meta: { totalPages: number } }>({
        queryKey: ['invoices', user?.id, page],
        queryFn: async () => (await api.getInvoices({ page, limit: 20 })).data,
    });
    const outstanding = useQuery<{ balance: number; daysOverdue: number }[]>({
        queryKey: ['outstanding-fees', user?.id],
        queryFn: async () => (await api.getOutstandingFees()).data,
        enabled: isAdmin,
    });
    const students = useQuery<Student[]>({
        queryKey: ['invoice-students', user?.id, search],
        queryFn: async () => (await api.getStudents({ limit: 25, search: search.trim() || undefined })).data.data,
        enabled: creating,
    });
    const catalog = useQuery({
        queryKey: registrationKeys.catalog(user?.id),
        queryFn: registrations.catalog,
        enabled: creating && user?.role === 'SCHOOL_ADMIN' && configuration.features.courseRegistration,
    });
    const save = useMutation({
        mutationFn: async () => {
            if (paying) {
                const { data } = await api.createPayment({
                    invoiceId: paying.id,
                    amount: Number(amount),
                    paymentMethod: method,
                    referenceNumber: reference.trim() || undefined,
                });
                return `Payment ${data.paymentNumber} recorded.`;
            }
            if (!student) throw new Error('Select a student');
            const { data } = await api.createInvoice({
                studentId: student.id,
                dueDate,
                registrationTermId: registrationTermId || undefined,
                items: [{ description: description.trim(), unitPrice: Number(amount) }],
            });
            setPage(1);
            return `Invoice ${data.invoiceNumber} created.`;
        },
        onSuccess: (notice) => {
            setMessage(notice);
            setCreating(false);
            setPaying(null);
            void queryClient.invalidateQueries({ queryKey: ['invoices'] });
            void queryClient.invalidateQueries({ queryKey: ['outstanding-fees'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
            void queryClient.invalidateQueries({ queryKey: registrationKeys.all });
        },
    });

    function open(invoice?: Invoice) {
        save.reset();
        setMessage('');
        setStudent(null);
        setSearch('');
        setDueDate('');
        setRegistrationTermId('');
        setDescription('');
        setAmount(invoice ? String(invoice.balanceAmount) : '');
        setMethod('CASH');
        setReference('');
        setPaying(invoice ?? null);
        setCreating(!invoice);
    }

    function close() {
        if (save.isPending) return;
        setCreating(false);
        setPaying(null);
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        save.mutate();
    }

    const error = isAxiosError(save.error) ? save.error.response?.data?.message : save.error?.message;

    return (
        <Stack spacing={3}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}>
                <Box>
                    <Typography variant="h4" component="h1">{configuration.labels.payments}</Typography>
                    <Typography color="text.secondary" sx={{ mt: 0.75 }}>
                        {isAdmin ? 'Issue invoices, record payments and check outstanding balances.' : 'View your invoices and outstanding balances.'}
                    </Typography>
                </Box>
                {isAdmin && <Button variant="contained" startIcon={<Add />} onClick={() => open()}>Create invoice</Button>}
            </Stack>
            {message && <Alert severity="success" onClose={() => setMessage('')}>{message}</Alert>}
            {outstanding.data && <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <Card sx={{ flex: 1 }}><CardContent><Typography color="text.secondary">Total outstanding</Typography>
                    <Typography variant="h4">{amountFormat.format(outstanding.data.reduce((sum, row) => sum + row.balance, 0))}</Typography></CardContent></Card>
                <Card sx={{ flex: 1 }}><CardContent><Typography color="text.secondary">Unpaid invoices</Typography>
                    <Typography variant="h4">{outstanding.data.length}</Typography></CardContent></Card>
                <Card sx={{ flex: 1 }}><CardContent><Typography color="text.secondary">Overdue invoices</Typography>
                    <Typography variant="h4">{outstanding.data.filter((row) => row.daysOverdue > 0).length}</Typography></CardContent></Card>
            </Stack>}
            {invoices.isError && <Alert severity="error" action={<Button onClick={() => invoices.refetch()}>Retry</Button>}>Invoices could not be loaded.</Alert>}
            {invoices.isLoading && <Typography role="status">Loading invoices…</Typography>}
            {invoices.data?.data.length === 0 && <Card><CardContent>
                <ReceiptLongOutlined color="primary" />
                <Typography variant="h6" component="h2">No invoices yet</Typography>
                {isAdmin && <Typography color="text.secondary">Create an invoice to start tracking a student’s balance.</Typography>}
            </CardContent></Card>}
            {!!invoices.data?.data.length && <Card>
                <TableContainer>
                    <Table aria-label="Invoices" size="small" sx={{ minWidth: 675 }}>
                        <TableHead><TableRow>
                            <TableCell>Invoice</TableCell><TableCell>Student</TableCell><TableCell>Due date</TableCell>
                            <TableCell align="right">Total</TableCell><TableCell align="right">Paid</TableCell><TableCell align="right">Balance</TableCell>
                            <TableCell>Status</TableCell>{isAdmin && <TableCell>Action</TableCell>}
                        </TableRow></TableHead>
                        <TableBody>{invoices.data.data.map((invoice) => <TableRow key={invoice.id}>
                            <TableCell component="th" scope="row">
                                {invoice.invoiceNumber}
                                {invoice.registrationTerm && <Typography variant="caption" display="block" color="text.secondary">
                                    {termLabel(invoice.registrationTerm)}
                                </Typography>}
                            </TableCell>
                            <TableCell>{studentName(invoice.student)}</TableCell>
                            <TableCell>{dateFormat.format(new Date(invoice.dueDate))}</TableCell>
                            <TableCell align="right">{amountFormat.format(Number(invoice.totalAmount))}</TableCell>
                            <TableCell align="right">{amountFormat.format(Number(invoice.paidAmount))}</TableCell>
                            <TableCell align="right">{amountFormat.format(Number(invoice.balanceAmount))}</TableCell>
                            <TableCell><Chip size="small" label={invoice.status} color={statusColor[invoice.status]} variant="outlined" /></TableCell>
                            {isAdmin && <TableCell>{invoice.status !== 'CANCELLED' && Number(invoice.balanceAmount) > 0 &&
                                <Button onClick={() => open(invoice)} size="small">Record payment</Button>}
                            </TableCell>}
                        </TableRow>)}</TableBody>
                    </Table>
                </TableContainer>
            </Card>}
            {(invoices.data?.meta.totalPages ?? 0) > 1 && <Pagination count={invoices.data!.meta.totalPages} page={page} onChange={(_, value) => setPage(value)} />}

            <Dialog open={creating || !!paying} onClose={close} fullWidth maxWidth="xs" aria-labelledby="payment-dialog-title">
                <Box component="form" onSubmit={submit}>
                    <DialogTitle id="payment-dialog-title">{paying ? 'Record payment' : 'Create invoice'}</DialogTitle>
                    <DialogContent dividers>
                        <Stack spacing={2}>
                            {save.isError && <Alert severity="error">{Array.isArray(error) ? error.join('. ') : error || 'The record could not be saved.'}</Alert>}
                            {paying ? <>
                                <Typography color="text.secondary">{paying.invoiceNumber} · Balance {amountFormat.format(Number(paying.balanceAmount))}</Typography>
                                <TextField select label="Payment method" value={method} onChange={(event) => setMethod(event.target.value)}>
                                    {methods.map(([value, label]) => <MenuItem value={value} key={value}>{label}</MenuItem>)}
                                </TextField>
                                <TextField label="Reference (optional)" value={reference} onChange={(event) => setReference(event.target.value)} />
                            </> : <>
                                <Autocomplete options={students.data ?? []} value={student} onChange={(_, value) => setStudent(value)}
                                    onInputChange={(_, value, reason) => { if (reason === 'input' || reason === 'clear') setSearch(value); }}
                                    filterOptions={(options) => options} isOptionEqualToValue={(a, b) => a.id === b.id}
                                    getOptionLabel={(option) => `${studentName(option)} (${option.studentId})`} loading={students.isFetching}
                                    renderInput={(params) => <TextField {...params} label="Student" required
                                        error={students.isError} helperText={students.isError ? 'Student search is unavailable.' : 'Search by name or student ID.'} />} />
                                <TextField required type="date" label="Due date" InputLabelProps={{ shrink: true }} value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                                {!!catalog.data?.terms.length && <TextField select label="Registration term" value={registrationTermId}
                                    onChange={(event) => setRegistrationTermId(event.target.value)}
                                    helperText="Link tuition to a term when payment is required for course registration.">
                                    <MenuItem value="">General invoice</MenuItem>
                                    {catalog.data.terms.map((term) => <MenuItem value={term.id} key={term.id}>{termLabel(term)}</MenuItem>)}
                                </TextField>}
                                <TextField required label="Fee description" value={description} onChange={(event) => setDescription(event.target.value)} />
                            </>}
                            <TextField required type="number" label="Amount" value={amount} onChange={(event) => setAmount(event.target.value)}
                                inputProps={{ min: paying ? 0.01 : 0, max: paying?.balanceAmount ?? 99999999.99, step: 0.01 }} />
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button disabled={save.isPending} onClick={close}>Cancel</Button>
                        <Button type="submit" variant="contained" disabled={save.isPending || (creating && (!student || !description.trim()))}>
                            {save.isPending ? 'Saving…' : paying ? 'Record payment' : 'Create invoice'}
                        </Button>
                    </DialogActions>
                </Box>
            </Dialog>
        </Stack>
    );
}
