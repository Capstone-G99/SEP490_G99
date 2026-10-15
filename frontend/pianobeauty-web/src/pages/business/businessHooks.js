import { useCallback, useEffect, useState } from 'react';
import { businessError } from '../../api/businessService';
import { getCurrentUser } from '../../api/authService';

export const currentRole = () => String(getCurrentUser()?.role || getCurrentUser()?.roleCode || '').toUpperCase();
export const isOwner = () => ['BUSINESS_OWNER', 'ADMIN'].includes(currentRole());
export function useBusinessLoad(loader, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // The caller supplies stable primitives in deps, like a selected tab or period.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async () => { setBusy(true); setError(''); try { setData(await loader()); } catch (e) { setError(businessError(e)); } finally { setBusy(false); } }, deps);
  useEffect(() => { load(); }, [load]);
  const run = async (action) => { setBusy(true); setError(''); try { await action(); await load(); } catch (e) { setError(businessError(e)); } finally { setBusy(false); } };
  return { data, error, busy, load, run };
}

