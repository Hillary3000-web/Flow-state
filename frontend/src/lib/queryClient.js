import { QueryClient } from '@tanstack/react-query';

/** Shared so code outside React (e.g. stores) can invalidate cached queries. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
  },
});
