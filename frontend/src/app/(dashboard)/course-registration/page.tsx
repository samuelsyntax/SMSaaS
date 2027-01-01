'use client';

import { Box, Stack, Typography } from '@mui/material';
import { useAuthStore } from '@/lib/store';
import { RegistrationOffice } from './RegistrationOffice';
import { StudentCourses } from './StudentCourses';

export default function CourseRegistrationPage() {
    const role = useAuthStore((state) => state.user?.role);
    return (
        <Stack spacing={3}>
            <Box>
                <Typography variant="h4" component="h1">Course Registration</Typography>
                <Typography color="text.secondary" sx={{ mt: 0.75 }}>
                    {role === 'STUDENT' ? 'Choose your courses and track your department’s decision.' : 'Manage course offerings and review student submissions.'}
                </Typography>
            </Box>
            {role === 'STUDENT' ? <StudentCourses /> : <RegistrationOffice isAdmin={role === 'SCHOOL_ADMIN'} />}
        </Stack>
    );
}
