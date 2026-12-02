import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import App from './App';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import './styles/premium-redesign.css';
import './styles/tokens.css';
import './styles/index.css';
import './styles/premium.css';
import './styles/mirror.css';
import './styles/foundation.css';
import './styles/public-pages.css';
import './styles/authenticated-pages.css';
import './styles/analytics-admin-pages.css';
import './styles/holo3d.css';
import './styles/redesign.css';
import './styles/theme-system.css';

const container = document.getElementById('root');
const root = createRoot(container);

root.render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </BrowserRouter>
    </MotionConfig>
  </React.StrictMode>
);
