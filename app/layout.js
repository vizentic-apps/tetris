import './globals.css';

export const metadata = { title: 'CyberLast — Tender & Cyber Compliance', description: 'Tender compliance matrices, regulatory library and remediation tracking.' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
