
"use client";

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { logAnalyticsEvent } from '@/lib/analytics-logger';
import { useAuth } from '@/contexts/auth-context';
import { useStore } from '@/contexts/store-context';

export function AnalyticsPageviewLogger({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { selectedStore } = useStore();

  React.useEffect(() => {
    if (pathname && user) { // Only log page views if a user is logged in and pathname is available
      logAnalyticsEvent({
        eventType: 'PAGE_VIEW',
        eventName: `${pathname.replace(/\//g, '_') || 'root'}_page_view`, // Sanitize pathname for event name
        pageOrModule: pathname,
        user,
        selectedStore,
      });
    }
  }, [pathname, user, selectedStore]);

  return <>{children}</>;
}
