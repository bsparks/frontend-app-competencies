import { ReactElement } from 'react';
import { IntlProvider } from '@openedx/frontend-base';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import renderAtProgressRoute from './renderAtProgressRoute';

/**
 * Renders an element at a Progress route inside the providers the shell supplies in
 * production: an `IntlProvider` and a `QueryClientProvider` with a fresh `QueryClient`, or
 * the one passed in. Returns the render result and that client.
 */
const renderWithProviders = (element: ReactElement, path: string, queryClient = new QueryClient()) => {
  const result = renderAtProgressRoute(
    <IntlProvider locale="en">
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </IntlProvider>,
    path,
  );
  return { ...result, queryClient };
};

export default renderWithProviders;
