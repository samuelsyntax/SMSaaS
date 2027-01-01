'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Alert,
    Box,
    Typography,
    Button,
    Card,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    IconButton,
    Tooltip,
    Chip,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { isAxiosError } from 'axios';
import { useAuthStore } from '@/lib/store';
import { api } from '@/lib/api';
import { usePortal } from '@/lib/portal';
import { ExamType } from '@/types';

interface ExamFormData {
    name: string;
    type: ExamType;
    subjectId: string;
    academicYearId: string;
    termId: string;
    date: string;
    duration: number;
    totalMarks: number;
    passingMarks: number;
}

type ExamPayload = Omit<ExamFormData, 'termId'> & { termId: string | null };

interface Exam {
    id: string;
    name: string;
    type: ExamType;
    date: string;
    duration: number;
    totalMarks: number;
    passingMarks: number;
    subjectId: string;
    academicYearId: string;
    termId: string | null;
    subject: { name: string; code: string };
    academicYear: { name: string };
}

export default function ExamsPage() {
    const { configuration } = usePortal();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.user);
    const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'SCHOOL_ADMIN';
    const canEdit = isAdmin || user?.role === 'TEACHER';

    const [openDialog, setOpenDialog] = useState(false);
    const [editingExam, setEditingExam] = useState<Exam | null>(null);
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 20 });

    const { control, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<ExamFormData>();

    // Fetch exams
    const { data, isLoading } = useQuery({
        queryKey: ['exams', paginationModel],
        queryFn: async () => {
            const response = await api.getExams({
                page: paginationModel.page + 1,
                limit: paginationModel.pageSize,
            });
            return response.data;
        },
    });

    // Fetch subjects for dropdown
    const { data: subjectsData } = useQuery({
        queryKey: ['subjects-all'],
        enabled: canEdit && openDialog,
        queryFn: async () => {
            const response = await api.getSubjects({ page: 1, limit: 100 });
            return response.data;
        },
    });

    const { data: years } = useQuery<{ id: string; name: string; school: { name: string }; terms: { id: string; name: string }[] }[]>({
        queryKey: ['exam-academic-years', user?.schoolId],
        queryFn: async () => (await api.getExamAcademicYears()).data,
        enabled: canEdit && openDialog,
    });

    const createMutation = useMutation({
        mutationFn: (data: ExamPayload) => api.createExam(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exams'] });
            handleCloseDialog();
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }: { id: string; data: ExamPayload }) =>
            api.updateExam(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exams'] });
            handleCloseDialog();
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => api.deleteExam(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exams'] });
        },
    });

    const handleOpenDialog = (exam?: Exam) => {
        createMutation.reset();
        updateMutation.reset();
        if (exam) {
            setEditingExam(exam);
            reset({
                name: exam.name,
                type: exam.type,
                date: exam.date?.slice(0, 10) ?? '',
                subjectId: exam.subjectId,
                academicYearId: exam.academicYearId,
                termId: exam.termId ?? '',
                duration: exam.duration,
                totalMarks: exam.totalMarks,
                passingMarks: exam.passingMarks,
            });
        } else {
            setEditingExam(null);
            reset({
                name: '',
                type: 'QUIZ',
                subjectId: '',
                academicYearId: '',
                termId: '',
                date: '',
                duration: 60,
                totalMarks: 100,
                passingMarks: 40,
            });
        }
        setOpenDialog(true);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
        setEditingExam(null);
        reset();
    };

    const onSubmit = (formData: ExamFormData) => {
        const payload = {
            ...formData,
            termId: formData.termId || null,
            duration: Number(formData.duration),
            totalMarks: Number(formData.totalMarks),
            passingMarks: Number(formData.passingMarks),
        };
        if (editingExam) {
            updateMutation.mutate({ id: editingExam.id, data: payload });
        } else {
            createMutation.mutate(payload);
        }
    };

    const handleDelete = (id: string) => {
        if (confirm('Are you sure you want to delete this exam?')) {
            deleteMutation.mutate(id);
        }
    };

    const getExamTypeColor = (type: ExamType) => {
        switch (type) {
            case 'FINAL':
                return 'error';
            case 'MIDTERM':
                return 'warning';
            case 'QUIZ':
                return 'info';
            case 'ASSIGNMENT':
                return 'success';
            case 'PROJECT':
                return 'secondary';
            default:
                return 'default';
        }
    };

    const columns: GridColDef[] = [
        { field: 'name', headerName: 'Exam Name', width: 200 },
        {
            field: 'type',
            headerName: 'Type',
            width: 120,
            renderCell: (params: GridRenderCellParams) => (
                <Chip
                    label={params.value}
                    color={getExamTypeColor(params.value as ExamType) as any}
                    size="small"
                />
            ),
        },
        {
            field: 'subject',
            headerName: 'Subject',
            width: 150,
            valueGetter: (params) => params.row.subject?.name || '-',
        },
        {
            field: 'academicYear',
            headerName: 'Academic year',
            width: 120,
            valueGetter: (params) => params.row.academicYear?.name || '-',
        },
        {
            field: 'date',
            headerName: 'Date',
            width: 120,
            valueGetter: (params) => params.value ? new Date(params.value).toLocaleDateString(undefined, { timeZone: 'UTC' }) : '?',
        },
        { field: 'duration', headerName: 'Duration (min)', width: 120 },
        { field: 'totalMarks', headerName: 'Max Marks', width: 100 },
        ...(canEdit
            ? [
                {
                    field: 'actions',
                    headerName: 'Actions',
                    width: 120,
                    sortable: false,
                    renderCell: (params: GridRenderCellParams) => (
                        <Box>
                            <Tooltip title="Edit">
                                <IconButton size="small" onClick={() => handleOpenDialog(params.row)}>
                                    <EditIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                            {isAdmin && (
                                <Tooltip title="Delete">
                                    <IconButton size="small" color="error" onClick={() => handleDelete(params.row.id)}>
                                        <DeleteIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>
                    ),
                },
            ]
            : []),
    ];

    const mutationError = createMutation.error ?? updateMutation.error;
    const serverMessage = isAxiosError(mutationError) ? mutationError.response?.data?.message : null;

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h4" fontWeight={600}>
                    {configuration.labels.exams}
                </Typography>
                {canEdit && (
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenDialog()}>
                        Schedule Exam
                    </Button>
                )}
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

            {/* Create/Edit Dialog */}
            <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
                <form onSubmit={handleSubmit(onSubmit)}>
                    <DialogTitle>{editingExam ? 'Edit Exam' : 'Schedule New Exam'}</DialogTitle>
                    <DialogContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                            {mutationError && <Alert severity="error">{Array.isArray(serverMessage) ? serverMessage.join('. ') : serverMessage || 'The exam could not be saved.'}</Alert>}
                            <Controller
                                name="name"
                                control={control}
                                rules={{ required: 'Exam name is required' }}
                                render={({ field }) => (
                                    <TextField {...field} label="Exam Name" error={!!errors.name} helperText={errors.name?.message} fullWidth />
                                )}
                            />

                            <Controller
                                name="type"
                                control={control}
                                rules={{ required: 'Exam type is required' }}
                                render={({ field }) => (
                                    <FormControl fullWidth error={!!errors.type}>
                                        <InputLabel id="exam-type-label">Exam Type</InputLabel>
                                        <Select {...field} labelId="exam-type-label" label="Exam Type">
                                            <MenuItem value="QUIZ">Quiz</MenuItem>
                                            <MenuItem value="MIDTERM">Midterm</MenuItem>
                                            <MenuItem value="FINAL">Final</MenuItem>
                                            <MenuItem value="ASSIGNMENT">Assignment</MenuItem>
                                            <MenuItem value="PROJECT">Project</MenuItem>
                                        </Select>
                                    </FormControl>
                                )}
                            />

                            <Controller
                                name="subjectId"
                                control={control}
                                rules={{ required: 'Subject is required' }}
                                render={({ field }) => (
                                    <FormControl fullWidth error={!!errors.subjectId}>
                                        <InputLabel id="exam-subject-label">Subject</InputLabel>
                                        <Select {...field} labelId="exam-subject-label" label="Subject">
                                            {subjectsData?.data?.map((subject: any) => (
                                                <MenuItem key={subject.id} value={subject.id}>
                                                    {subject.name} ({subject.code})
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                )}
                            />

                            <Controller
                                name="academicYearId"
                                control={control}
                                rules={{ required: 'Academic year is required' }}
                                render={({ field }) => (
                                    <TextField {...field} select label="Academic year" error={!!errors.academicYearId}
                                        onChange={(event) => { field.onChange(event); setValue('termId', ''); }}
                                        helperText={errors.academicYearId?.message ||
                                            (years?.length === 0 ? 'Set up an academic year before scheduling an exam.' : '')} fullWidth>
                                        <MenuItem value="" disabled>Choose an academic year</MenuItem>
                                        {years?.map((year) => (
                                            <MenuItem key={year.id} value={year.id}>
                                                {user?.role === 'SUPER_ADMIN' ? year.school.name + ' ? ' : ''}{year.name}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                )}
                            />

                            <Controller name="termId" control={control} render={({ field }) => (
                                <TextField {...field} select label="Term" fullWidth>
                                    <MenuItem value="">No term</MenuItem>
                                    {years?.find((year) => year.id === watch('academicYearId'))?.terms.map((term) => (
                                        <MenuItem key={term.id} value={term.id}>{term.name}</MenuItem>
                                    ))}
                                </TextField>
                            )} />

                            <Controller
                                name="date"
                                control={control}
                                rules={{ required: 'Exam date is required' }}
                                render={({ field }) => (
                                    <TextField {...field} label="Exam Date" type="date" InputLabelProps={{ shrink: true }} error={!!errors.date} helperText={errors.date?.message} fullWidth />
                                )}
                            />

                            <Box sx={{ display: 'flex', gap: 2 }}>
                                <Controller
                                    name="duration"
                                    control={control}
                                    rules={{ required: 'Duration is required', min: 1 }}
                                    render={({ field }) => (
                                        <TextField {...field} label="Duration (min)" type="number" error={!!errors.duration} fullWidth />
                                    )}
                                />
                            </Box>

                            <Box sx={{ display: 'flex', gap: 2 }}>
                                <Controller
                                    name="totalMarks"
                                    control={control}
                                    rules={{ required: 'Max marks is required', min: 1 }}
                                    render={({ field }) => (
                                        <TextField {...field} label="Max Marks" type="number" error={!!errors.totalMarks} fullWidth />
                                    )}
                                />
                                <Controller
                                    name="passingMarks"
                                    control={control}
                                    rules={{ required: 'Passing marks is required', min: 0 }}
                                    render={({ field }) => (
                                        <TextField {...field} label="Passing Marks" type="number" error={!!errors.passingMarks} fullWidth />
                                    )}
                                />
                            </Box>
                        </Box>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={handleCloseDialog}>Cancel</Button>
                        <Button type="submit" variant="contained" disabled={createMutation.isPending || updateMutation.isPending}>
                            {editingExam ? 'Update' : 'Create'}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>
        </Box>
    );
}
