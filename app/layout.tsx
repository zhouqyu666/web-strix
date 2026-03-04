export const metadata = {
  title: 'Web Strix',
  description: 'Web UI for Strix security scans',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'Arial, sans-serif', background: '#0b1020', color: '#e6e8ee' }}>
        {children}
      </body>
    </html>
  );
}
