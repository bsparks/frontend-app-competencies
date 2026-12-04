import { useEffect } from 'react';
import { logError } from '@openedx/frontend-base';
import { matchQuery, type QueryCacheNotifyEvent, useQueryClient } from '@tanstack/react-query';

import { appId } from '@src/constants';

const appQueries = { queryKey: [appId] };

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

/**
 * Retry policy for the criteria request: never retry a 4xx response, otherwise retry once.
 */
export const shouldRetryCriteriaQuery = (failureCount: number, error: Error): boolean => {
  const status = getResponseStatus(error);
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }
  return failureCount < 1;
};

/** Logs this app's failed queries on the shell's client, once per client. */
export const useQueryErrorLogging = () => {
  const queryClient = useQueryClient();
  useEffect(() => {
    // Never unsubscribed: every component on the client shares the listener, and subscribing it
    // again is a no-op because the cache keeps its listeners in a set.
    queryClient.getQueryCache().subscribe(logAppQueryError);
  }, [queryClient]);
};
