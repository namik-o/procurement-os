import { useCallback, useEffect, useState } from 'react';

type Result = { data: unknown; error: { message: string } | null };

// Runs a database query when the screen opens and keeps track of loading and errors.
// "query" must be a function defined outside the component, so it stays the same.
export function useQuery<T>(query: () => PromiseLike<Result>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await query();
    if (result.error) {
      setError(result.error.message);
    } else {
      setError(null);
      setData(result.data as T);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, error, reload: load };
}
