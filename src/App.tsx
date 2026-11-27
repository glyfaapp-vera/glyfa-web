import { RouterProvider } from 'react-router/dom';
import { ToastProvider } from '@/components/ui/Toast';
import { LanguageProvider } from '@/i18n/language';
import { router } from '@/routes';
import { SessionProvider } from '@/session/SessionProvider';

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <SessionProvider>
          <RouterProvider router={router} />
        </SessionProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
