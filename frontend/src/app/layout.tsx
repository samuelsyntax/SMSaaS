import { Metadata } from 'next';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { QueryProvider } from '@/components/providers/QueryProvider';
import '@fontsource-variable/manrope';
import '@fontsource-variable/fraunces';

export const metadata: Metadata = {
    title: 'SMSaaS | School portals',
    description: 'Create institution portals and manage academic records, attendance and fees.',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <body>
                <QueryProvider>
                    <ThemeProvider>{children}</ThemeProvider>
                </QueryProvider>
            </body>
        </html>
    );
}
