import { useEffect, useState } from 'react';
import { googleCopy } from '@/data/googleCopy';
import { GOOGLE_MESSAGE, parseGoogleReturn, type GoogleReturn } from '@/lib/googleSignIn';

// where Google sends the pop-up back (src/lib/googleSignIn.ts): pass the token on, then close
export function GoogleReturnPage() {
  const [left, setLeft] = useState(false);

  useEffect(() => {
    const message: GoogleReturn = { type: GOOGLE_MESSAGE, ...parseGoogleReturn(window.location.hash) };
    // keep the token out of the history
    window.history.replaceState(null, '', window.location.pathname);
    const channel = new BroadcastChannel(GOOGLE_MESSAGE);
    channel.postMessage(message);
    channel.close();
    window.opener?.postMessage(message, window.location.origin);
    window.close();
    // a browser that won't let it close
    const timer = window.setTimeout(() => setLeft(true), 600);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="font-body flex min-h-dvh items-center justify-center p-6 text-center text-[15px] text-[#666666]">
      <p role="status">{left ? googleCopy.returnClose : googleCopy.returning}</p>
    </main>
  );
}
