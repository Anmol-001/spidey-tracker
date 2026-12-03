import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { NotFoundPage } from '../pages/NotFoundPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { AccountPage } from '../pages/AccountPage';
import { GuestOnly } from '../features/auth/components/GuestOnly';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { Spinner } from '../components/ui/Spinner';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    hydrateFallbackElement: <Spinner />,
    children: [
      {
        // Code-split: framer-motion is only used here
        index: true,
        lazy: () => import('../pages/HomePage').then((m) => ({ Component: m.HomePage })),
      },
      {
        element: <GuestOnly />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterPage /> },
        ],
      },
      {
        // Any signed-in user; role-restricted sections use <RequireAuth roles={[...]} />
        element: <RequireAuth />,
        children: [
          { path: 'account', element: <AccountPage /> },
          // Incident pages pull in Leaflet, so they are code-split
          {
            path: 'incidents',
            lazy: () =>
              import('../pages/IncidentsPage').then((m) => ({ Component: m.IncidentsPage })),
          },
          {
            path: 'incidents/new',
            lazy: () =>
              import('../pages/ReportIncidentPage').then((m) => ({
                Component: m.ReportIncidentPage,
              })),
          },
          {
            path: 'incidents/:id',
            lazy: () =>
              import('../pages/IncidentDetailPage').then((m) => ({
                Component: m.IncidentDetailPage,
              })),
          },
        ],
      },
      {
        element: <RequireAuth roles={['admin']} />,
        children: [
          {
            path: 'admin/users',
            lazy: () =>
              import('../pages/AdminUsersPage').then((m) => ({ Component: m.AdminUsersPage })),
          },
        ],
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);

export const AppRoutes: React.FC = () => {
  return <RouterProvider router={router} />;
};
