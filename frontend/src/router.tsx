import { createBrowserRouter } from 'react-router-dom'

import { RootLayout } from './layouts/RootLayout'
import { GamePage } from './pages/GamePage'
import { AdminPage } from './pages/AdminPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { SubmitPromptPage } from './pages/SubmitPromptPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RouteError, ShellError } from './pages/RouteError'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <ShellError />,
    children: [
      {
        // A crashing page renders its error inside the layout, so the navigation keeps working.
        errorElement: <RouteError />,
        children: [
          { index: true, element: <GamePage /> },
          { path: 'admin', element: <AdminPage /> },
          { path: 'leaderboard', element: <LeaderboardPage /> },
          { path: 'submit', element: <SubmitPromptPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
