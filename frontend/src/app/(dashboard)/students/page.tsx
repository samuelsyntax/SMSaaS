'use client';

import { useAuthStore } from '@/lib/store';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Alert,
    Box,
    Typography,
    Button,
    Card,
    Checkbox,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    FormControlLabel,
    TextField,
    IconButton,
    Tooltip,
    Chip,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { Add as AddIcon, HowToRegOutlined, PersonAddAltOutlined, Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { api } from '@/lib/api';
import { Student } from '@/types';
import { isAxiosError } from 'axios';
import { EnrollmentDialog } from '@/components/EnrollmentDialog';
import { GuardianDialog } from '@/components/GuardianDialog';
import { usePortal } from '@/lib/portal';

interface StudentFormData {
    email: string;
    password?: string;
    firstName: string;
    lastName: string;
    phone?: string;
    dateOfBirth?: string;
    gender?: string;
    address?: string;
    customFields?: Student['customFields'];
}

export default function StudentsPage() {
    const queryClient = useQueryClient();
    const role = useAuthStore((state) => state.user?.role);
    const { configuration } = usePortal();
    const canManage = role === 'SCHOOL_ADMIN' || role === 'SUPER_ADMIN';
    const [enrollingStudent, setEnrollingStudent] = useState<Student | null>(null);
    const [guardianStudent, setGuardianStudent] = useState<Student | null>(null);
    const [guardianCreated, setGuardianCreated] = useState(false);
    const [openDialog, setOpenDialog] = useState(false);
    const [editingStudent, setEditingStudent] = useState<Student | null>(null);
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 20 });

    const { control, handleSubmit, reset, formState: { errors } } = useForm<StudentFormData>();

    const { data, isLoading } = useQuery({
        queryKey: ['students', paginationModel],
        queryFn: async () => {
            const response = await api.getStudents({
                page: paginationModel.page + 1,
                limit: paginationModel.pageSize,
            });
            return response.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: (data: StudentFormData) => api.createStudent(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['students'] });
            handleCloseDialog();
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }: { id: string; data: StudentFormData }) =>
            api.updateStudent(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['students'] });
            handleCloseDialog();
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => api.deleteStudent(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['students'] });
        },
    });

    const handleOpenDialog = (student?: Student) => {
        createMutation.reset();
        updateMutation.reset();
        const customFields = Object.fromEntries(configuration.studentFields.map((field) => {
            const stored = student?.customFields?.[field.key];
            const matches = (field.type === 'text' && typeof stored === 'string') ||
                (field.type === 'number' && typeof stored === 'number') ||
                (field.type === 'checkbox' && typeof stored === 'boolean');
            return [field.key, matches ? stored : field.type === 'checkbox' ? false : null];
        }));
        if (student) {
            setEditingStudent(student);
            reset({
                email: student.user.email,
                firstName: student.user.firstName,
                lastName: student.user.lastName,
                phone: student.user.phone || '',
                dateOfBirth: student.dateOfBirth ? new Date(student.dateOfBirth).toISOString().split('T')[0] : '',
                gender: student.gender || '',
                address: student.address || '',
                customFields,
            });
        } else {
            setEditingStudent(null);
            reset({
                email: '',
                password: '',
                firstName: '',
                lastName: '',
                phone: '',
                dateOfBirth: '',
                gender: '',
                address: '',
                customFields,
            });
        }
        setOpenDialog(true);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
        setEditingStudent(null);
        reset();
    };

    const onSubmit = (formData: StudentFormData) => {
        const payload = {
            ...formData,
            dateOfBirth: formData.dateOfBirth || undefined,
            gender: formData.gender || undefined,
            customFields: editingStudent ? Object.fromEntries(Object.entries(formData.customFields ?? {})
                .filter(([key, value]) => value !== null || editingStudent.customFields?.[key] != null)) : formData.customFields,
        };
        if (editingStudent) {
            updateMutation.mutate({ id: editingStudent.id, data: payload });
        } else {
            createMutation.mutate(payload);
        }
    };

    const handleDelete = (id: string) => {
        if (confirm('Are you sure you want to delete this student?')) {
            deleteMutation.mutate(id);
        }
    };

    const columns: GridColDef[] = [
        { field: 'studentId', headerName: 'Student ID', width: 130 },
        {
            field: 'name',
            headerName: 'Name',
            width: 180,
            valueGetter: (params) => `${params.row.user?.firstName} ${params.row.user?.lastName}`,
        },
        { field: 'email', headerName: 'Email', width: 200, valueGetter: (params) => params.row.user?.email },
        {
            field: 'class',
            headerName: 'Class',
            width: 120,
            valueGetter: (params) => params.row.currentClass?.name || '-',
        },
        {
            field: 'status',
            headerName: 'Status',
            width: 100,
            renderCell: (params: GridRenderCellParams) => (
                <Chip
                    label={params.row.user?.isActive ? 'Active' : 'Inactive'}
                    color={params.row.user?.isActive ? 'success' : 'default'}
                    size="small"
                />
            ),
        },
        ...(canManage ? [{
            field: 'actions',
            headerName: 'Actions',
            width: role === 'SCHOOL_ADMIN' ? 144 : 128,
            sortable: false,
            renderCell: (params: GridRenderCellParams) => (
                <Box>
                    <Tooltip title="Enroll">
                        <IconButton aria-label="Enroll student" size="small" onClick={() => setEnrollingStudent(params.row)}>
                            <HowToRegOutlined fontSize="small" />
                        </IconButton>
                    </Tooltip>
                    {role === 'SCHOOL_ADMIN' && <Tooltip title="Add guardian">
                        <IconButton aria-label="Add guardian" size="small" onClick={() => { setGuardianCreated(false); setGuardianStudent(params.row); }}>
                            <PersonAddAltOutlined fontSize="small" />
                        </IconButton>
                    </Tooltip>}
                    <Tooltip title="Edit">
                        <IconButton aria-label="Edit student" size="small" onClick={() => handleOpenDialog(params.row)}>
                            <EditIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                        <IconButton size="small" color="error" onClick={() => handleDelete(params.row.id)}>
                            <DeleteIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>
            ),
        }] : []),
    ];
    const mutationError = createMutation.error ?? updateMutation.error;
    const errorMessage = isAxiosError(mutationError) ? mutationError.response?.data?.message : null;

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h4" component="h1" fontWeight={600}>
                    {configuration.labels.students}
                </Typography>
                {canManage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenDialog()}>
                    Add Student
                </Button>}
            </Box>

            <Card>
                <DataGrid
                    rows={data?.data || []}
                    columns={columns}
                    rowCount={data?.meta?.total || 0}
                    loading={isLoading}
                    paginationMode="server"
                    paginationModel={paginationModel}
                    onPaginationModelChange={setPaginationModel}
                    pageSizeOptions={[10, 20, 50]}
                    disableRowSelectionOnClick
                    autoHeight
                    sx={{ border: 'none' }}
                />
            </Card>

            {enrollingStudent && <EnrollmentDialog student={enrollingStudent} onClose={() => setEnrollingStudent(null)} />}
            {guardianCreated && <Alert severity="success" sx={{ mt: 2 }} onClose={() => setGuardianCreated(false)}>Guardian account created and linked.</Alert>}
            {guardianStudent && <GuardianDialog student={guardianStudent} onClose={() => setGuardianStudent(null)}
                onCreated={() => { setGuardianStudent(null); setGuardianCreated(true); }} />}

            {/* Create/Edit Dialog */}
            <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
                <form onSubmit={handleSubmit(onSubmit)}>
                    <DialogTitle>{editingStudent ? 'Edit Student' : 'Add New Student'}</DialogTitle>
                    <DialogContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                            {mutationError && <Alert severity="error">
                                {Array.isArray(errorMessage) ? errorMessage.join('. ') : errorMessage || 'The student could not be saved.'}
                            </Alert>}
                            {configuration.studentFields.map((definition) => <Controller key={definition.key} control={control}
                                name={`customFields.${definition.key}`}
                                render={({ field }) => definition.type === 'checkbox'
                                    ? <FormControlLabel label={definition.label} control={<Checkbox checked={field.value === true}
                                        onChange={(_, checked) => field.onChange(checked)} />} />
                                    : <TextField label={definition.label} fullWidth required={definition.required && !editingStudent}
                                        type={definition.type === 'number' ? 'number' : 'text'} value={field.value ?? ''}
                                        onChange={(event) => {
                                            const value = event.target.value;
                                            field.onChange(value === '' ? null : definition.type === 'number' ? Number(value) : value);
                                        }} />}
                            />)}
                            <Controller
                                name="firstName"
                                control={control}
                                rules={{ required: 'First name is required' }}
                                render={({ field }) => (
                                    <TextField {...field} label="First Name" error={!!errors.firstName} helperText={errors.firstName?.message} fullWidth />
                                )}
                            />
                            <Controller
                                name="lastName"
                                control={control}
                                rules={{ required: 'Last name is required' }}
                                render={({ field }) => (
                                    <TextField {...field} label="Last Name" error={!!errors.lastName} helperText={errors.lastName?.message} fullWidth />
                                )}
                            />
                            <Controller
                                name="email"
                                control={control}
                                rules={{ required: 'Email is required', pattern: { value: /^\S+@\S+$/i, message: 'Invalid email' } }}
                                render={({ field }) => (
                                    <TextField {...field} label="Email" type="email" error={!!errors.email} helperText={errors.email?.message} fullWidth />
                                )}
                            />
                            {!editingStudent && (
                                <Controller
                                    name="password"
                                    control={control}
                                    rules={{ required: 'Password is required', minLength: { value: 6, message: 'Min 6 characters' } }}
                                    render={({ field }) => (
                                        <TextField {...field} label="Password" type="password" error={!!errors.password} helperText={errors.password?.message} fullWidth />
                                    )}
                                />
                            )}
                            <Controller
                                name="phone"
                                control={control}
                                render={({ field }) => <TextField {...field} label="Phone" fullWidth />}
                            />
                            <Controller
                                name="dateOfBirth"
                                control={control}
                                render={({ field }) => <TextField {...field} label="Date of Birth" type="date" InputLabelProps={{ shrink: true }} fullWidth />}
                            />
                        </Box>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={handleCloseDialog}>Cancel</Button>
                        <Button type="submit" variant="contained" disabled={createMutation.isPending || updateMutation.isPending}>
                            {editingStudent ? 'Update' : 'Create'}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>
        </Box>
    );
}
