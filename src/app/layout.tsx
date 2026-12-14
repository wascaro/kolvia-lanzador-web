import type { Metadata, Viewport } from 'next';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import './globals.css';
import { SesionProvider } from '@/lib/sesion';
import { ToastProvider } from '@/components/Toast';

export const metadata: Metadata = {
  title: 'Lanzador de servicios · Kolvia',
  description: 'Lanza servicios a tu grupo de WhatsApp y lleva el control de tus aportes.',
  icons: { icon: '/kolvia-icon.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#16231D', colorScheme: 'light' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es">
      <body><SesionProvider><ToastProvider>{children}</ToastProvider></SesionProvider></body>
    </html>
  );
}
