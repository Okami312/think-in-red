import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export type Role = 'admin' | 'user';

/** Who is making an authenticated request (set by JwtAuthGuard). */
export type Actor = { id: number; email: string; role: Role };

/** JWT claims we issue. `role` is absent on tokens issued before user accounts existed. */
export type TokenPayload = { sub: number; email: string; role?: Role };

export function actorFromPayload(payload: TokenPayload): Actor {
  // Only admins could sign in before roles were added, so a role-less token is an admin's.
  return {
    id: payload.sub,
    email: payload.email,
    role: payload.role ?? 'admin',
  };
}

/** Injects the Actor of a route protected by JwtAuthGuard. */
export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Actor =>
    ctx.switchToHttp().getRequest<{ actor: Actor }>().actor,
);
