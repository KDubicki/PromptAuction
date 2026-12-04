import { createBrowserRouter } from 'react-router-dom'

import { PublicLayout } from './layouts/PublicLayout'
import { RequireAdmin } from './layouts/RequireAdmin'
import { RootLayout } from './layouts/RootLayout'
import { ThemeRoot } from './layouts/ThemeRoot'
import { GamePage } from './pages/GamePage'
import { AdminPage } from './pages/AdminPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { LoginPage } from './pages/LoginPage'
import { SubmitPromptPage } from './pages/SubmitPromptPage'
import { WatchPage } from './pages/WatchPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PublicError } from './pages/PublicError'
import { RouteError, ShellError } from './pages/RouteError'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <ThemeRoot />,
    errorElement: <ShellError />,
    children: [
      { path: 'login', element: <LoginPage /> },
      {
        // Players open their game here from the organiser's link; no login, no way into the admin side.
        element: <PublicLayout />,
        errorElement: <PublicError />,
        children: [
          { path: 'watch/:token', element: <WatchPage /> },
          { path: 'submit', element: <SubmitPromptPage /> },
        ],
      },
      {
        element: <RequireAdmin />,
        children: [
          {
            element: <RootLayout />,
            children: [
              {
                // A crashing page renders its error inside the layout, so the navigation keeps working.
                errorElement: <RouteError />,
                children: [
                  { index: true, element: <GamePage /> },
                  { path: 'admin', element: <AdminPage /> },
                  { path: 'leaderboard', element: <LeaderboardPage /> },
                  { path: '*', element: <NotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
