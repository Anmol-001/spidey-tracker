import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes } from './routes/AppRoutes';
import { tokenStorage } from './services/token.storage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5000,
    },
  },
});

// Drop every cached server response when a session ends (sign-out, expiry, deactivation),
// so the next account never sees the previous one's data
let previousToken = tokenStorage.get();
tokenStorage.subscribe(() => {
  const token = tokenStorage.get();
  if (previousToken !== null && token === null) queryClient.clear();
  previousToken = token;
});

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AppRoutes />
    </QueryClientProvider>
  );
};
