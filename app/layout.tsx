import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Clear Path | HR Decision Clarity',
  description: 'Make the right HR decision before it becomes a problem.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
