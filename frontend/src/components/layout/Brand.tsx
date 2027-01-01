import Link from 'next/link';
import { AutoStoriesOutlined } from '@mui/icons-material';
import { Box, Stack, Typography } from '@mui/material';

export function Brand({ href = '/', compact = false }: { href?: string; compact?: boolean }) {
    return <Stack component={Link} href={href} direction="row" spacing={1.2} alignItems="center"
        aria-label={href === '/' ? 'SMSaaS home' : 'SMSaaS dashboard'}
        sx={{ width: 'fit-content', color: 'text.primary', textDecoration: 'none', borderRadius: 2, '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: 4 } }}>
        <Box sx={{ display: 'grid', placeItems: 'center', width: compact ? 34 : 38, height: compact ? 34 : 38,
            bgcolor: 'primary.dark', color: '#f1f4dd', borderRadius: '11px' }}>
            <AutoStoriesOutlined sx={{ fontSize: compact ? 19 : 22 }} />
        </Box>
        <Typography component="span" sx={{ fontWeight: 850, fontSize: compact ? '1.1rem' : '1.2rem', letterSpacing: '-.055em' }}>SMSaaS</Typography>
    </Stack>;
}
