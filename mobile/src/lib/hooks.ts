import { useApi } from './api';
import { useSession } from './session';

/** Fetch company data, refetching when the user switches company or account. */
export function useCompanyApi<T = any>(path: string | null, pollMs?: number) {
  const { epoch } = useSession();
  return useApi<T>(path ? `${path}${path.includes('?') ? '&' : '?'}v=${epoch}` : null, pollMs);
}
