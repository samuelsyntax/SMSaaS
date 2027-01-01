import { AutoStoriesOutlined, CalendarTodayOutlined, DashboardOutlined, GroupsOutlined, TuneOutlined } from '@mui/icons-material';
import { Box, Stack, Typography } from '@mui/material';

const modules = [
    { name: 'People', icon: GroupsOutlined, background: '#e4ebdf', color: '#25483b' },
    { name: 'Calendar', icon: CalendarTodayOutlined, background: '#f1e7ce', color: '#5a4828' },
    { name: 'Portal design', icon: TuneOutlined, background: '#e9e6f2', color: '#493a61' },
];

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const schedule = [
    { day: 1, row: 2, color: '#afc9ac' },
    { day: 2, row: 3, color: '#ddd0ed' },
    { day: 3, row: 2, color: '#e8ce8f' },
    { day: 3, row: 4, color: '#afc9ac' },
    { day: 4, row: 3, color: '#afc9ac' },
    { day: 5, row: 4, color: '#e8ce8f' },
];

export function PortalIllustration() {
    return <Box aria-hidden="true" sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', px: { xs: '5%', sm: '6%' },
        bgcolor: '#15392f', backgroundImage: 'radial-gradient(ellipse at 75% 12%, #4f7152, transparent 60%), linear-gradient(135deg, #1c493a, #102d27)',
        overflow: 'hidden', pointerEvents: 'none' }}>
        <Box sx={{ position: 'absolute', inset: 0, opacity: 0.25,
            backgroundImage: 'linear-gradient(#bcd0a955 1px, transparent 1px), linear-gradient(90deg, #bcd0a955 1px, transparent 1px)',
            backgroundSize: '28px 28px', maskImage: 'linear-gradient(145deg, black, transparent 64%)' }} />
        <Box sx={{ position: 'absolute', width: '79%', aspectRatio: '1', right: '-21%', bottom: '-32%', border: '1px solid #d4dfaa50',
            borderRadius: '50%', boxShadow: '0 0 0 28px #d4dfaa13, 0 0 0 56px #d4dfaa0d, 0 0 0 84px #d4dfaa08' }} />
        <Box sx={{ position: 'relative', width: '100%', minHeight: { lg: '64%' }, overflow: 'hidden', borderRadius: { xs: 2, sm: 3 },
            border: '1px solid #f5f4eb', bgcolor: '#f6f5ee', color: '#172a21', boxShadow: '0 24px 64px #0a211c80',
            display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)' }}>
            <Stack spacing={{ xs: 1.2, sm: 2, lg: 2.5 }} alignItems="center" sx={{ py: { xs: 1.25, sm: 2.4, lg: 3 }, px: { xs: 1, sm: 1.8, lg: 2.3 }, bgcolor: '#e7ece1' }}>
                <AutoStoriesOutlined sx={{ fontSize: { xs: 17, sm: 23 }, color: '#214738' }} />
                <DashboardOutlined sx={{ fontSize: { xs: 15, sm: 19 }, color: '#315d48' }} />
                <GroupsOutlined sx={{ fontSize: { xs: 15, sm: 19 }, color: '#315d48' }} />
                <CalendarTodayOutlined sx={{ fontSize: { xs: 14, sm: 18 }, color: '#315d48' }} />
            </Stack>
            <Box sx={{ display: 'grid', gridTemplateRows: 'auto auto 1fr', p: { xs: 1.25, sm: 2.5, lg: 3 } }}>
                <Typography sx={{ fontWeight: 850, letterSpacing: '-.045em', fontSize: { xs: '1rem', sm: '1.55rem', lg: '1.8rem' } }}>School workspace</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: { xs: 0.6, sm: 1.1 }, mt: { xs: 0.75, sm: 1.5 } }}>
                    {modules.map(({ name, icon: Icon, background, color }) => <Box key={name} sx={{ bgcolor: background, color, borderRadius: 1.3, p: { xs: 0.65, sm: 1.15, lg: 1.5 } }}>
                        <Icon sx={{ display: 'block', fontSize: { xs: 13, sm: 19 } }} />
                        <Typography sx={{ mt: 0.45, fontWeight: 800, lineHeight: 1.25, fontSize: { xs: '0.55rem', sm: '0.75rem' } }}>{name}</Typography>
                    </Box>)}
                </Box>
                <Box sx={{ display: 'grid', mt: { xs: 0.75, sm: 1.5, lg: 2 }, p: { xs: 0.6, sm: 1.2, lg: 1.5 }, bgcolor: '#fffdf8', border: '1px solid #dce4d7', borderRadius: 1.35 }}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gridTemplateRows: { xs: 'auto repeat(3, 10px)', sm: 'auto repeat(3, 18px)', lg: 'auto repeat(3, minmax(22px, 1fr))' },
                        gap: { xs: 0.45, sm: 0.65 } }}>
                        {days.map((day) => <Typography key={day} textAlign="center" sx={{ fontWeight: 750, color: '#51655a', fontSize: { xs: '0.55rem', sm: '0.7rem' } }}>{day}</Typography>)}
                        {Array.from({ length: 15 }, (_, i) => {
                            const day = (i % 5) + 1;
                            const row = Math.floor(i / 5) + 2;
                            const color = schedule.find((item) => item.day === day && item.row === row)?.color;
                            return <Box key={i} sx={{ bgcolor: color ?? '#f0f0e9', borderRadius: '3px' }} />;
                        })}
                    </Box>
                </Box>
            </Box>
        </Box>
    </Box>;
}
