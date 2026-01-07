"use client";
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from '@/lib/utils';

interface StatsCardProps {
  title: string;
  value: string | React.ReactNode;
  description?: string;
  icon: LucideIcon;
  className?: string;
  iconClassName?: string;
  onClick?: () => void;
  children?: React.ReactNode; // To allow for additional elements like alert icons
}

export function StatsCard({ title, value, description, icon: Icon, className, iconClassName, onClick, children }: StatsCardProps) {
  return (
    <Card
      className={cn(
        "shadow-lg hover:shadow-xl transition-shadow duration-300 relative", // Added relative for positioning children
        onClick && "cursor-pointer hover:ring-2 hover:ring-primary/30 dark:hover:ring-primary/70",
        className
      )}
      onClick={onClick}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={cn("h-5 w-5 text-muted-foreground", iconClassName)} />
      </CardHeader>
      <CardContent>
        {typeof value === 'string' ? (
            <div className="text-3xl font-bold text-foreground">{value}</div>
        ) : (
            value 
        )}
        {description && <p className="text-xs text-muted-foreground pt-1">{description}</p>}
      </CardContent>
      {children}
    </Card>
  );
}
