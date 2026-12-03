export interface RequestPasswordResetInput {
  email: string;
}

export interface CompletePasswordResetInput {
  /** The password reset token, as it arrived in the email. */
  token: string;
  newPassword: string;
}
