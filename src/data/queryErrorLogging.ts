import { useEffect } from 'react';
import { logError } from '@openedx/frontend-base';
import { matchQuery, type QueryCacheNotifyEvent, type QueryClient, useQueryClient } from '@tanstack/react-query';

import { appId } from '@src/constants';

const appQueries = { queryKey: [appId] };

// Clients this app already listens to.  The subscription is never removed: the listener is
// shared by every component on the client, so a per-hook cleanup would remove it while other
// components on the same client still need it.
const subscribedClients = new WeakSet<QueryClient>();

const logAppQueryError = (event: QueryCacheNotifyEvent) => {
  if (
    event.type === 'updated'
    && event.action.type === 'error'
    && matchQuery(appQueries, event.query)
  ) {
    logError(event.action.error);
  }
};

/**
 * Returns the HTTP status of a failed request, or `undefined` when the error has none.
 */
export const getResponseStatus = (error: unknown): number | undefined => (
  (error as { response?: { status?: number } } | null)?.response?.status
);

/**
 * Query retry policy: never retry a 4xx response, otherwise retry up to three times.
 */
export const shouldRetryQuery = (failureCount: number, error: Error): boolean => {
  const status = getResponseStatus(error);
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }
  return failureCount < 3;
};

/** Logs this app's failed queries on the shell's client, once per client. */
export const useQueryErrorLogging = () => {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!subscribedClients.has(queryClient)) {
      subscribedClients.add(queryClient);
      queryClient.getQueryCache().subscribe(logAppQueryError);
    }
  }, [queryClient]);
};
