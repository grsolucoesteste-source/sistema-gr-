
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  actionButton?: ReactNode;
}

export function PageHeader({ title, description, actionButton }: PageHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-headline">{title}</h1>
        {description && <p className="text-muted-foreground mt-1">{description}</p>}
      </div>
      {actionButton && <div>{actionButton}</div>}
    </div>
  );
}
