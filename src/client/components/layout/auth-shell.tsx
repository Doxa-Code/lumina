import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';

interface AuthShellProps {
  title: string;
  description: string;
  children: React.ReactNode;
  /** A line under the content, usually the way to another of these pages. */
  footer?: React.ReactNode;
}

/** The frame of the pages someone sees before signing in: the Tracklime logo, a title and the content, in a centered card. */
export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img src="/assets/logo-icon.svg" alt="Tracklime" className="mx-auto h-12 w-12 mb-4" />
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          {children}
          {footer && <p className="mt-4 text-center text-sm text-muted-foreground">{footer}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
