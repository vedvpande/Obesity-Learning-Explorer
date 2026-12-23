import { Route, Routes } from 'react-router'
import AuthProvider from './auth/AuthProvider.tsx'
import RequireAuth from './auth/RequireAuth.tsx'
import AppLayout from './layouts/AppLayout.tsx'
import AuthLayout from './layouts/AuthLayout.tsx'
import PublicLayout from './layouts/PublicLayout.tsx'
import AboutPage from './pages/AboutPage.tsx'
import ExplorePage from './pages/ExplorePage.tsx'
import LandingPage from './pages/LandingPage.tsx'
import LearnPage from './pages/LearnPage.tsx'
import LicensesPage from './pages/LicensesPage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import MyReportPage from './pages/MyReportPage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import PremiumPage from './pages/PremiumPage.tsx'
import RankingsPage from './pages/RankingsPage.tsx'

// Three layouts, one design system:
// public pages, the sign-in page, and signed-in pages.
function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/rankings" element={<RankingsPage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/licenses" element={<LicensesPage />} />
          <Route path="/premium" element={<PremiumPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route path="/my-report" element={<MyReportPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}

export default App
