import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import SignInLayout from './layouts/SignInLayout.jsx'
import WelcomeLayout from './layouts/WelcomeLayout.jsx'
import MainLayout from './components/MainLayout.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { loadRegistrationDraft } from './utils/userStorage.js'
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx'
import HomePage from './pages/HomePage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import RegisterWizard from './pages/RegisterWizard.jsx'
import SignInPage from './pages/SignInPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import WelcomePage from './pages/WelcomePage.jsx'

function AppRoutes() {
  const { user } = useAuth()
  const registrationDraft = loadRegistrationDraft()
  const isLoggedIn = Boolean(user?.onboardingComplete && user?.accessToken)
  const completingGoogleRegistration = Boolean(registrationDraft?.fromGoogle)
  const blockRegister = isLoggedIn && !completingGoogleRegistration

  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/signin" replace />} />
      <Route
        path="/signin"
        element={
          isLoggedIn ? (
            <Navigate to="/home" replace />
          ) : (
            <SignInLayout>
              <SignInPage />
            </SignInLayout>
          )
        }
      />
      <Route
        path="/forgot-password"
        element={
          isLoggedIn ? (
            <Navigate to="/home" replace />
          ) : (
            <SignInLayout>
              <ForgotPasswordPage />
            </SignInLayout>
          )
        }
      />
      <Route
        path="/register"
        element={
          blockRegister ? (
            <Navigate to="/home" replace />
          ) : (
            <SignInLayout>
              <RegisterWizard />
            </SignInLayout>
          )
        }
      />
      <Route
        path="/about"
        element={
          isLoggedIn ? (
            <Navigate to="/home" replace />
          ) : (
            <WelcomeLayout>
              <AboutPage />
            </WelcomeLayout>
          )
        }
      />
      <Route
        path="/"
        element={
          isLoggedIn ? (
            <Navigate to="/home" replace />
          ) : (
            <WelcomeLayout>
              <WelcomePage />
            </WelcomeLayout>
          )
        }
      />
      <Route
        path="/home"
        element={
          isLoggedIn ? (
            <MainLayout>
              <HomePage />
            </MainLayout>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route
        path="/profile"
        element={
          isLoggedIn ? (
            <MainLayout>
              <ProfilePage />
            </MainLayout>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
