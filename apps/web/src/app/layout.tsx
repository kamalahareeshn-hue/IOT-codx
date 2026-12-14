import type { Metadata } from 'next';
import { AuthProvider } from '@/lib/auth-store';
import { ProjectWorkspaceProvider } from '@/lib/project-store';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: 'IOT Codx — Build, Connect, Simulate',
  description:
    'AI-powered web electronics and microcontroller simulation platform inspired by Wokwi.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)] selection:bg-cyan-500/30 selection:text-cyan-100">
        <AuthProvider>
          <ProjectWorkspaceProvider>{children}</ProjectWorkspaceProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
