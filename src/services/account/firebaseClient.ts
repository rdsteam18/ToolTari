import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
export const apiBase: string | undefined = import.meta.env.VITE_TOOLTARI_API_URL?.replace(/\/$/, '');
export const configured = Object.values(config).every(Boolean) && Boolean(apiBase);
export const auth = configured ? getAuth(getApps()[0] || initializeApp(config)) : null;
