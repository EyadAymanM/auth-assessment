import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await super.canActivate(context);
    } catch {
      // Allow anonymous visits when no token or an expired token is supplied.
    }
    return true;
  }

  override handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser {
    return user;
  }
}
