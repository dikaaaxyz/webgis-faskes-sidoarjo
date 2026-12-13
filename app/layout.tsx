import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: '--font-plus-jakarta',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Analisis Jangkauan Faskes Kabupaten Sidoarjo | WebGIS',
  description:
    'Dashboard WebGIS interaktif analisis jangkauan fasilitas kesehatan radius 2 km dan wilayah blank spot di Kabupaten Sidoarjo.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id" className={`${plusJakartaSans.variable} h-full antialiased`}>
      <body className="h-full overflow-hidden bg-slate-50 text-slate-800 font-sans">
        {children}
      </body>
    </html>
  );
}
