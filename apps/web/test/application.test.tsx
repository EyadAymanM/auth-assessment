import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/auth-context';
import { ThemeProvider } from '@/context/theme-context';
import {
  apiClient,
  AUTH_EXPIRED_EVENT,
  setStoredTokens,
  TOKEN_STORAGE_KEY,
} from '@/lib/api';

function renderAt(initialRoute: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );
}

describe('ApplicationPage and ProtectedRoute', () => {
  it('redirects unauthenticated users from /app to /signin', async () => {
    renderAt('/app');

    expect(
      await screen.findByRole('heading', { name: /sign in to solis/i }),
    ).toBeInTheDocument();
  });

  it('greets the authenticated user, loads recent activity, toggles theme, and logs out', async () => {
    const user = userEvent.setup();
    setStoredTokens({
      accessToken: 'valid-access',
      refreshToken: 'valid-refresh',
      expiresIn: 900,
    });

    vi.spyOn(apiClient, 'getProfile').mockResolvedValue({
      user: {
        id: 'u-3',
        name: 'Eyad Hassan',
        email: 'eyad@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      session: {
        currentSessionId: 's-3',
        activeSessions: 1,
        linkedProviders: [],
      },
    });
    vi.spyOn(apiClient, 'getActivity').mockResolvedValue({
      total: 1,
      items: [
        {
          id: 'act-1',
          type: 'SIGN_IN',
          path: '/api/auth/signin',
          method: 'POST',
          ipAddress: '127.0.0.1',
          metadata: null,
          createdAt: '2026-12-08T12:00:00.000Z',
        },
      ],
    });
    const logoutSpy = vi
      .spyOn(apiClient, 'logout')
      .mockResolvedValue({ message: 'Signed out successfully' });

    renderAt('/app');

    expect(
      await screen.findByRole('heading', { name: /welcome, eyad hassan/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/welcome to the application\./i)).toBeInTheDocument();

    // Toggle dark mode
    await user.click(
      screen.getByRole('button', { name: /switch to dark mode/i }),
    );
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Expand recent activity drawer
    await user.click(screen.getByRole('button', { name: /recent activity/i }));
    expect(await screen.findByText(/signed in/i)).toBeInTheDocument();

    // Log out ends session and redirects to /signin
    await user.click(screen.getByRole('button', { name: /^log out$/i }));
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /sign in to solis/i }),
      ).toBeInTheDocument();
    });
  });

  it('revokes all active sessions when clicking Log out all devices', async () => {
    const user = userEvent.setup();
    setStoredTokens({
      accessToken: 'valid-access',
      refreshToken: 'valid-refresh',
      expiresIn: 900,
    });

    vi.spyOn(apiClient, 'getProfile').mockResolvedValue({
      user: {
        id: 'u-3',
        name: 'Eyad Hassan',
        email: 'eyad@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      session: {
        currentSessionId: 's-3',
        activeSessions: 3,
        linkedProviders: [],
      },
    });
    const logoutAllSpy = vi
      .spyOn(apiClient, 'logoutAll')
      .mockResolvedValue({
        message: 'All sessions ended successfully',
        revokedSessions: 3,
      });

    renderAt('/app');

    expect(await screen.findByText(/3 active sessions/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /^log out all devices$/i }),
    );
    expect(logoutAllSpy).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /sign in to solis/i }),
      ).toBeInTheDocument();
    });
  });

  it('redirects /app to /signin immediately when the session expires mid-use', async () => {
    setStoredTokens({
      accessToken: 'valid-access',
      refreshToken: 'valid-refresh',
      expiresIn: 900,
    });

    vi.spyOn(apiClient, 'getProfile').mockResolvedValue({
      user: {
        id: 'u-4',
        name: 'Eyad Hassan',
        email: 'eyad@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      session: {
        currentSessionId: 's-4',
        activeSessions: 1,
        linkedProviders: [],
      },
    });

    renderAt('/app');

    expect(
      await screen.findByRole('heading', { name: /welcome, eyad hassan/i }),
    ).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    });

    expect(
      await screen.findByRole('heading', { name: /sign in to solis/i }),
    ).toBeInTheDocument();
  });

  it('signs out an open /app tab immediately when another tab clears auth tokens', async () => {
    setStoredTokens({
      accessToken: 'valid-access',
      refreshToken: 'valid-refresh',
      expiresIn: 900,
    });

    vi.spyOn(apiClient, 'getProfile').mockResolvedValue({
      user: {
        id: 'u-5',
        name: 'Eyad Hassan',
        email: 'eyad@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      session: {
        currentSessionId: 's-5',
        activeSessions: 1,
        linkedProviders: [],
      },
    });

    renderAt('/app');

    expect(
      await screen.findByRole('heading', { name: /welcome, eyad hassan/i }),
    ).toBeInTheDocument();

    act(() => {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: TOKEN_STORAGE_KEY,
          oldValue: '{"accessToken":"valid-access"}',
          newValue: null,
        }),
      );
    });

    expect(
      await screen.findByRole('heading', { name: /sign in to solis/i }),
    ).toBeInTheDocument();
  });

  it('sends the stored refreshToken when calling apiClient.logout()', async () => {
    setStoredTokens({
      accessToken: 'expired-access',
      refreshToken: 'active-refresh-token',
      expiresIn: 900,
    });

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Signed out successfully' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await apiClient.logout();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/logout$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ refreshToken: 'active-refresh-token' }),
      }),
    );
  });
});
