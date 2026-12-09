import { isLeft, right } from '../../../../../../shared/either.js';
import { changePasswordSchema, updateProfileSchema } from '../../../../../../shared/account-schemas.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { protectedProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { ChangePassword } from '../../../application/usecases/change-password.js';
import type { UpdateProfile } from '../../../application/usecases/update-profile.js';
import { generateToken } from '../auth/jwt.js';

export interface AccountUseCases {
  updateProfile: UpdateProfile;
  changePassword: ChangePassword;
}

/** What the signed-in user does to their own account: always on themselves, never on another user. */
export function createAccountRouter(useCases: AccountUseCases) {
  return router({
    updateProfile: protectedProcedure
      .input(updateProfileSchema)
      .mutation(({ ctx, input }) => unwrap(() => useCases.updateProfile.execute({ ...input, userId: ctx.user.id }))),

    /**
     * The new password ends every session started before it, this one included, so the answer carries a new
     * session token for the user who changed it.
     */
    changePassword: protectedProcedure.input(changePasswordSchema).mutation(({ ctx, input }) =>
      unwrap(async () => {
        const changed = await useCases.changePassword.execute({ ...input, userId: ctx.user.id });
        if (isLeft(changed)) return changed;
        return right({ token: generateToken({ userId: ctx.user.id }) });
      }),
    ),
  });
}
