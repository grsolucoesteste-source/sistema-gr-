"use client";

import * as React from "react";
import { ChevronsUpDown, Store, Check, PlusCircle, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
} from "@/components/ui/command";
import { useStore } from "@/contexts/store-context";
import { useUserProfile } from "@/contexts/user-profile-context";
import type { Store as StoreType } from "@/lib/types";
import { useSidebar } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";

interface StoreSwitcherProps {
    className?: string;
}

export function StoreSwitcher({ className }: StoreSwitcherProps) {
    const router = useRouter();
    const { selectedStore, availableStores, setSelectedStore, loadingStores } = useStore();
    const { canCreateStore, getMaxStores, userProfile } = useUserProfile();
    const { state: sidebarState } = useSidebar();
    const [open, setOpen] = React.useState(false);

    const handleSelectStore = (store: StoreType) => {
        setSelectedStore(store);
        setOpen(false);
    };

    const handleCreateStore = () => {
        setOpen(false);
        router.push("/lojas/nova");
    };

    const isCollapsed = sidebarState === "collapsed";
    const canCreate = canCreateStore(availableStores.length);
    const maxStores = getMaxStores();

    if (loadingStores) {
        return (
            <div className={cn(
                "flex items-center gap-2 p-2 rounded-md bg-sidebar-accent/50 animate-pulse",
                isCollapsed ? "justify-center" : "",
                className
            )}>
                <Store className="h-5 w-5 text-muted-foreground" />
                {!isCollapsed && <span className="text-sm text-muted-foreground">Carregando...</span>}
            </div>
        );
    }

    if (!selectedStore) {
        return (
            <Button
                variant="outline"
                className={cn("w-full justify-start gap-2", className)}
                onClick={() => router.push("/selecionar-loja")}
            >
                <Store className="h-4 w-4" />
                {!isCollapsed && <span>Selecionar Loja</span>}
            </Button>
        );
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    role="combobox"
                    aria-expanded={open}
                    aria-label="Selecionar loja"
                    className={cn(
                        "w-full justify-between bg-sidebar-accent hover:bg-sidebar-accent/80 text-sidebar-accent-foreground",
                        isCollapsed ? "justify-center px-2" : "px-3",
                        className
                    )}
                >
                    <div className={cn("flex items-center gap-2 truncate", isCollapsed && "justify-center")}>
                        <Store className="h-4 w-4 shrink-0" />
                        {!isCollapsed && (
                            <span className="truncate text-sm font-medium">
                                {selectedStore.name}
                            </span>
                        )}
                    </div>
                    {!isCollapsed && <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[280px] p-0" align="start" side="right">
                <Command>
                    <CommandInput placeholder="Buscar loja..." />
                    <CommandList>
                        <CommandEmpty>Nenhuma loja encontrada.</CommandEmpty>
                        <CommandGroup heading={
                            <div className="flex items-center justify-between">
                                <span>Suas Lojas</span>
                                <Badge variant="outline" className="text-xs">
                                    {availableStores.length}/{maxStores}
                                </Badge>
                            </div>
                        }>
                            {availableStores.map((store) => (
                                <CommandItem
                                    key={store.id}
                                    onSelect={() => handleSelectStore(store)}
                                    className="cursor-pointer"
                                >
                                    <Store className="mr-2 h-4 w-4" />
                                    <span className="truncate">{store.name}</span>
                                    {selectedStore?.id === store.id && (
                                        <Check className="ml-auto h-4 w-4 text-primary" />
                                    )}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                        <CommandSeparator />
                        <CommandGroup>
                            {canCreate ? (
                                <CommandItem onSelect={handleCreateStore} className="cursor-pointer">
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    <span>Criar Nova Loja</span>
                                </CommandItem>
                            ) : (
                                <CommandItem disabled className="cursor-not-allowed opacity-50">
                                    <Lock className="mr-2 h-4 w-4" />
                                    <span className="flex-1">Limite atingido</span>
                                    <Badge variant="secondary" className="text-xs">
                                        {userProfile?.plan}
                                    </Badge>
                                </CommandItem>
                            )}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
