import * as React from 'react';
import { Label } from './label';

/** What ties a control to the label and to the error of its field. */
export interface FormFieldControl {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FormFieldProps {
  label: React.ReactNode;
  error?: string;
  children: (control: FormFieldControl) => React.ReactNode;
}

/** A labelled control with its error underneath. Spread `control` on the input, select or textarea of the field. */
export function FormField({ label, error, children }: FormFieldProps) {
  const id = React.useId();
  const errorId = `${id}-error`;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? errorId : undefined })}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
