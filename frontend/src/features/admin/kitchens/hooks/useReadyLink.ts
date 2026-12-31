import { useCallback, useEffect, useState } from 'react';
import { getReadyToken } from 'api/restaurant/kiosk.api';
import { isAbort } from 'api/http';
import { readyPath } from 'config/routes';
import { useToastAction } from 'hooks/async/useToastAction';

/** The link of the customer ready screen. `renew` makes a new one: the old link, and any screen using it, stops working. */
export function useReadyLink() {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { busy, run } = useToastAction();

  useEffect(() => {
    let live = true;
    getReadyToken()
      .then(({ token }) => { if (live) setUrl(`${window.location.origin}${readyPath(token)}`); })
      .catch((e: unknown) => { if (live && !isAbort(e)) setError(e); });
    return () => { live = false; };
  }, []);

  const renew = useCallback(() => run(async () => {
    const { token } = await getReadyToken(true);
    setUrl(`${window.location.origin}${readyPath(token)}`);
  }, { success: 'New link made. Open it on the customer screen.', failure: 'Could not make a new link' }), [run]);

  return { url, error, busy, renew };
}
