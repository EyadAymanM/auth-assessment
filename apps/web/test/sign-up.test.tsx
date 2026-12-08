import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/auth-context';
import { ThemeProvider } from '@/context/theme-context';
import { apiClient } from '@/lib/api';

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

describe('SignUpPage', () => {
  it('enforces name, email, and password validation rules before submitting', async () => {
    const user = userEvent.setup();
    const signUpSpy = vi.spyOn(apiClient, 'signUp');

    renderAt('/signup');

    await user.type(screen.getByLabelText(/full name/i), 'Al');
    await user.type(screen.getByLabelText(/email address/i), 'not-an-email');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText(/name must be at least 3 characters long/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/enter a valid email address/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 8 characters long/i),
    ).toBeInTheDocument();
    expect(signUpSpy).not.toHaveBeenCalled();
  });

  it('requires a special character in the password', async () => {
    const user = userEvent.setup();
    renderAt('/signup');

    await user.type(screen.getByLabelText(/full name/i), 'Alex Morgan');
    await user.type(
      screen.getByLabelText(/email address/i),
      'alex@solis.example',
    );
    await user.type(screen.getByLabelText(/^password$/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText(
        /password must contain at least one special character/i,
      ),
    ).toBeInTheDocument();
  });

  it('creates an account and enters the Application page on valid submit', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'signUp').mockResolvedValue({
      user: {
        id: 'u-1',
        name: 'Alex Morgan',
        email: 'alex@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      tokens: {
        accessToken: 'access-123',
        refreshToken: 'refresh-123',
        expiresIn: 900,
      },
    });
    vi.spyOn(apiClient, 'getProfile').mockResolvedValue({
      user: {
        id: 'u-1',
        name: 'Alex Morgan',
        email: 'alex@solis.example',
        avatarUrl: null,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      session: {
        currentSessionId: 's-1',
        activeSessions: 1,
        linkedProviders: [],
      },
    });

    renderAt('/signup');

    await user.type(screen.getByLabelText(/full name/i), 'Alex Morgan');
    await user.type(
      screen.getByLabelText(/email address/i),
      'alex@solis.example',
    );
    await user.type(screen.getByLabelText(/^password$/i), 'Solis#2026!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /welcome, alex morgan/i }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/welcome to the application\./i)).toBeInTheDocument();
  });
});
