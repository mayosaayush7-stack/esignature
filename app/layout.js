import './globals.css'
import { Toaster } from 'sonner'

export const metadata = {
  title: 'SignFlow - E-Signature Platform',
  description: 'Professional electronic signature solution for PDF documents',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  )
}
