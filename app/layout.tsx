import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sentiment Cut Agent for n8n',
  description:
    'Generate an agent workflow that segments video based on sentiment analysis using n8n.'
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
