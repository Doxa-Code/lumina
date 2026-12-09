export interface UpdateProfileInput {
  /** The signed-in user, who edits only their own profile. */
  userId: string;
  name: string;
  email: string;
  /** Needed only when the email changes. */
  currentPassword?: string;
}

export interface ChangePasswordInput {
  /** The signed-in user, who changes only their own password. */
  userId: string;
  currentPassword: string;
  newPassword: string;
}

/** The profile as the signed-in user sees it. */
export interface ProfileOutput {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}
