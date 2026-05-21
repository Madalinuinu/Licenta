import { useCallback, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import AuthLayout from './components/AuthLayout.jsx'
import MainLayout from './components/MainLayout.jsx'
import SplashScreen from './components/SplashScreen.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import AuthPage from './pages/AuthPage.jsx'
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx'
import HomePage from './pages/HomePage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import RegisterWizard from './pages/RegisterWizard.jsx'

function AppRoutes() {
  const { user } = useAuth()
  const isLoggedIn = Boolean(user?.onboardingComplete && user?.accessToken)

  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route
        path="/forgot-password"
        element={
          isLoggedIn ? (
            <Navigate to="/home" replace />
          ) : (
            <AuthLayout>
              <ForgotPasswordPage />
            </AuthLayout>
          )
        }
      />
      <Route
        path="/register"
        element={
          isLoggedIn ? (
            <Navigate to="/home" replace />
          ) : (
            <AuthLayout>
              <RegisterWizard />
            </AuthLayout>
          )
        }
      />
      <Route
        path="/"
        element={
          isLoggedIn ? (
            <Navigate to="/home" replace />
          ) : (
            <AuthLayout>
              <AuthPage />
            </AuthLayout>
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
  const [showSplash, setShowSplash] = useState(true)
  const finishSplash = useCallback(() => setShowSplash(false), [])

  if (showSplash) {
    return <SplashScreen onFinish={finishSplash} />
  }

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
