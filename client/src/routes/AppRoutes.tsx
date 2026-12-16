import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { NotFoundPage } from '../pages/NotFoundPage';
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
        // Code-split: only visitors who open the landing page download it
        index: true,
        lazy: () => import('../pages/HomePage').then((m) => ({ Component: m.HomePage })),
      },
      {
        // Code-split: the forms pull in Zod, react-hook-form and the resolver
        element: <GuestOnly />,
        children: [
          {
            path: 'login',
            lazy: () => import('../pages/LoginPage').then((m) => ({ Component: m.LoginPage })),
          },
          {
            path: 'register',
            lazy: () =>
              import('../pages/RegisterPage').then((m) => ({ Component: m.RegisterPage })),
          },
        ],
      },
      {
        // Any signed-in user; role-restricted sections use <RequireAuth roles={[...]} />
        element: <RequireAuth />,
        children: [
          {
            path: 'account',
            lazy: () => import('../pages/AccountPage').then((m) => ({ Component: m.AccountPage })),
          },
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
          {
            path: 'incidents/:id/edit',
            lazy: () =>
              import('../pages/EditIncidentPage').then((m) => ({
                Component: m.EditIncidentPage,
              })),
          },
        ],
      },
      {
        element: <RequireAuth roles={['responder', 'admin']} />,
        children: [
          {
            path: 'dashboard',
            lazy: () =>
              import('../pages/DashboardPage').then((m) => ({ Component: m.DashboardPage })),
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
          {
            path: 'admin/system',
            lazy: () =>
              import('../pages/AdminSystemPage').then((m) => ({ Component: m.AdminSystemPage })),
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
