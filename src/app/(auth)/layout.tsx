
import type { ReactNode } from 'react';

// This layout is for authentication pages like login, signup, etc.
// It should be a minimal layout without the main app sidebar or header.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background">
      {children}
    </div>
  );
}
