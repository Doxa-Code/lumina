import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  name: string;
  /** The server sends null for a user without avatar. */
  avatarUrl?: string | null;
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  role?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  organizations: Organization[];
  currentOrganization: Organization | null;
  setAuth: (user: User, token: string, organizations: Organization[]) => void;
  setCurrentOrganization: (org: Organization) => void;
  setOrganizations: (orgs: Organization[]) => void;
  /** Takes the profile the server answered after the user edited it. */
  updateUser: (user: User) => void;
  /** Keeps the session going with the token the server issued, e.g. after a password change ended the old one. */
  renewToken: (token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      organizations: [],
      currentOrganization: null,
      setAuth: (user, token, organizations) => {
        localStorage.setItem('token', token);
        set({
          user,
          token,
          organizations,
          currentOrganization: organizations[0] || null,
        });
      },
      setCurrentOrganization: (org) => {
        set({ currentOrganization: org });
      },
      setOrganizations: (orgs) => {
        set({ organizations: orgs });
      },
      updateUser: (user) => {
        set({ user });
      },
      renewToken: (token) => {
        localStorage.setItem('token', token);
        set({ token });
      },
      logout: () => {
        localStorage.removeItem('token');
        set({
          user: null,
          token: null,
          organizations: [],
          currentOrganization: null,
        });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        organizations: state.organizations,
        currentOrganization: state.currentOrganization,
      }),
    }
  )
);
