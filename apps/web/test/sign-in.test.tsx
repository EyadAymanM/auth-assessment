import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/auth-context';
import { ThemeProvider } from '@/context/theme-context';
import { ApiError, apiClient } from '@/lib/api';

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

describe('SignInPage', () => {
  it('displays server authentication errors while preserving typed email', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'signIn').mockRejectedValue(
      new ApiError('Invalid email or password', 401),
    );

    renderAt('/signin');

    const emailInput = screen.getByLabelText(/email address/i);
    await user.type(emailInput, 'alex@solis.example');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass1!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText(/invalid email or password/i),
    ).toBeInTheDocument();
    expect(emailInput).toHaveValue('alex@solis.example');
  });

  it('signs in and navigates to the protected Application page', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'signIn').mockResolvedValue({
      user: {
        id: 'u-2',
        name: 'Samira Chen',
        email: 'samira@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      tokens: {
        accessToken: 'access-abc',
        refreshToken: 'refresh-abc',
        expiresIn: 900,
      },
    });
    vi.spyOn(apiClient, 'getProfile').mockResolvedValue({
      user: {
        id: 'u-2',
        name: 'Samira Chen',
        email: 'samira@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      session: {
        currentSessionId: 's-2',
        activeSessions: 1,
        linkedProviders: [],
      },
    });

    renderAt('/signin');

    await user.type(
      screen.getByLabelText(/email address/i),
      'samira@solis.example',
    );
    await user.type(screen.getByLabelText(/^password$/i), 'Solis#2026!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /welcome, samira chen/i }),
      ).toBeInTheDocument();
    });
  });

  it('signs in with Google when VITE_GOOGLE_CLIENT_ID is configured', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client.apps.googleusercontent.com');

    let capturedCallback:
      | ((response: { credential?: string }) => void)
      | undefined;

    window.google = {
      accounts: {
        id: {
          initialize: vi.fn((config) => {
            capturedCallback = config.callback;
          }),
          renderButton: vi.fn((parent) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = 'Sign in with Google';
            btn.onclick = () =>
              capturedCallback?.({ credential: 'mock-google-id-token' });
            parent.appendChild(btn);
          }),
          cancel: vi.fn(),
        },
      },
    };

    const googleSpy = vi
      .spyOn(apiClient, 'signInWithGoogle')
      .mockResolvedValue({
        user: {
          id: 'u-google-1',
          name: 'Maya Lin',
          email: 'maya@solis.example',
          avatarUrl: 'https://lh3.googleusercontent.com/maya.png',
          createdAt: '2026-12-08T10:00:00.000Z',
        },
        tokens: {
          accessToken: 'google-access',
          refreshToken: 'google-refresh',
          expiresIn: 900,
        },
      });
    vi.spyOn(apiClient, 'getProfile').mockResolvedValue({
      user: {
        id: 'u-google-1',
        name: 'Maya Lin',
        email: 'maya@solis.example',
        avatarUrl: 'https://lh3.googleusercontent.com/maya.png',
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      session: {
        currentSessionId: 's-g-1',
        activeSessions: 1,
        linkedProviders: ['GOOGLE'],
      },
    });

    const user = userEvent.setup();
    renderAt('/signin');

    const googleButton = await screen.findByRole('button', {
      name: /sign in with google/i,
    });
    await user.click(googleButton);

    expect(googleSpy).toHaveBeenCalledWith({
      credential: 'mock-google-id-token',
    });
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /welcome, maya lin/i }),
      ).toBeInTheDocument();
    });

    delete window.google;
    vi.unstubAllEnvs();
  });
});
