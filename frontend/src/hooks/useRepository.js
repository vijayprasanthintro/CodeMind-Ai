import { useCallback, useEffect, useState } from 'react';
import { repositoryService } from '../services/repositoryService';
import { getErrorMessage } from '../utils/format';

export function useRepository(repositoryId) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!repositoryId) return null;
    try {
      const result = await repositoryService.get(repositoryId);
      setData(result);
      setError('');
      return result;
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load this repository'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [repositoryId]);

  useEffect(() => {
    setLoading(true);
    refresh();
  }, [refresh]);

  return { data, repository: data?.repository || null, languages: data?.languages || [], loading, error, refresh, setData };
}
