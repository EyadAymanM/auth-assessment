export interface JwtPayload {
  sub: string;
  email: string;
  sid: string;
  type: 'access' | 'refresh';
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  sessionId: string;
  createdAt: Date;
}
