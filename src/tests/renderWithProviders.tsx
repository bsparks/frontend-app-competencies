import { ReactElement } from 'react';
import { IntlProvider } from '@openedx/frontend-base';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';

/**
 * Renders an element inside the providers the shell supplies in production:
 * an `IntlProvider` and a `QueryClientProvider` with a fresh `QueryClient`.
 * Returns the render result and that client.
 */
const renderWithProviders = (element: ReactElement) => {
  const queryClient = new QueryClient();
  const result = render(
    <IntlProvider locale="en">
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </IntlProvider>,
  );
  return { ...result, queryClient };
};

export default renderWithProviders;
