'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, LinearProgress, Stack, Typography } from '@mui/material';
import { ArrowForward } from '@mui/icons-material';
import { api } from '@/lib/api';
import { portalLabel, portalRouteEnabled, PortalSection, usePortal } from '@/lib/portal';
import { useAuthStore } from '@/lib/store';
import { roleCanAccessRoute } from '@/lib/useRouteGuard';

const relatedPaths = {
    none: '', attendance: '/attendance', grades: '/grades', payments: '/payments', courseRegistration: '/course-registration',
};
const relatedLabels = { none: '', attendance: 'Attendance', grades: 'Grades', payments: 'Fees & Payments', courseRegistration: 'Course registration' };

export default function PortalSectionPage() {
    const { section: key } = useParams<{ section: string }>();
    const { configuration, version, isLoading } = usePortal();
    const user = useAuthStore((state) => state.user);
    const client = useQueryClient();
    const section = configuration.sections.find((entry) => entry.key === key);
    const queryKey = ['portal-section', user?.id, key, version];
    const progress = useQuery<{ section: PortalSection; completed: string[] }>({
        queryKey,
        queryFn: async () => (await api.getPortalSection(key)).data,
        enabled: !!section?.tasks.length,
    });
    const save = useMutation({
        mutationFn: ({ task, complete }: { task: string; complete: boolean }) => api.updatePortalTask(key, task, complete),
        onSuccess: (_, { task, complete }) => client.setQueryData<{ section: PortalSection; completed: string[] }>(queryKey, (current) =>
            current && { ...current, completed: complete ? Array.from(new Set([...current.completed, task])) : current.completed.filter((item) => item !== task) }),
    });
    if (isLoading) return <LinearProgress aria-label="Loading section" />;
    if (!section) return <Alert severity="info" action={<Button component={Link} href="/dashboard">Dashboard</Button>}>This section is unavailable.</Alert>;

    const href = relatedPaths[section.relatedModule];
    const relatedAvailable = !!href && !!user && roleCanAccessRoute(href, user.role) && portalRouteEnabled(href, configuration);
    const completed = progress.data?.completed ?? [];
    return <Stack spacing={3} sx={{ maxWidth: 900 }}>
        <Box>
            <Typography variant="h4" component="h1">{section.title}</Typography>
            {section.description && <Typography sx={{ mt: 1, overflowWrap: 'anywhere' }} color="text.secondary">{section.description}</Typography>}
            {relatedAvailable && <Button component={Link} href={href} sx={{ mt: 2 }} variant="outlined" endIcon={<ArrowForward />}>
                {portalLabel(href, relatedLabels[section.relatedModule], configuration)}
            </Button>}
        </Box>
        {!!section.tasks.length && <Card component="section" aria-label="Personal checklist">
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack spacing={1.5}>
                    <Typography component="h2" variant="h6">Your checklist</Typography>
                    {progress.isLoading && <LinearProgress aria-label="Loading checklist" />}
                    {progress.isError && <Alert severity="error" action={<Button onClick={() => progress.refetch()}>Retry</Button>}>Could not load your progress.</Alert>}
                    {save.isError && <Alert severity="error">Could not save your progress. Try again.</Alert>}
                    {progress.isSuccess && <>
                        <Typography color="text.secondary" variant="body2" role="status">{completed.length} of {section.tasks.length} complete</Typography>
                        {section.tasks.map((task) => <FormControlLabel key={task.key} label={task.title} control={<Checkbox
                            checked={save.isPending && save.variables.task === task.key ? save.variables.complete : completed.includes(task.key)}
                            disabled={save.isPending}
                            onChange={(_, complete) => save.mutate({ task: task.key, complete })} />} />)}
                    </>}
                </Stack>
            </CardContent>
        </Card>}
    </Stack>;
}
