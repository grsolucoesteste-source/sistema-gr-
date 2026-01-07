
import type { Employee, EmployeeRole, PermissionModuleKey } from './types';
import { PERMISSION_MODULES } from './types';

// Central mapping of routes to permission keys
const PATH_TO_PERMISSION_KEY: Record<string, PermissionModuleKey> = {
    '/dashboard': 'dashboard',
    '/pdv': 'pdv',
    '/vendas': 'vendas',
    '/os': 'os',
    '/orcamentos': 'orcamentos',
    '/agendamentos': 'agendamentos',
    '/gerenciar-produtos': 'produtos',
    '/categorias': 'categorias',
    '/clientes': 'clientes',
    '/funcionarios': 'funcionarios',
    '/compras': 'compras',
    '/despesas': 'despesas',
    '/transferencias': 'transferencias',
    '/nfe': 'nfe',
    '/nfce': 'nfce',
    '/relatorios': 'relatorios',
    '/notificacoes': 'notificacoes',
    '/configuracoes': 'configuracoes',
    '/analytics': 'analytics',
};

// Defines which routes are accessible for each role.
const PERMISSIONS: Record<Exclude<EmployeeRole, 'Personalizado'>, PermissionModuleKey[]> = {
  'Gerente': Object.keys(PERMISSION_MODULES) as PermissionModuleKey[],
  'Vendedor': [ 'dashboard', 'pdv', 'vendas', 'orcamentos', 'clientes', 'produtos', 'categorias', 'notificacoes', 'agendamentos'],
  'Caixa': [ 'dashboard', 'pdv', 'vendas', 'clientes', 'notificacoes', 'agendamentos' ],
  'Técnico': [ 'dashboard', 'os', 'orcamentos', 'produtos', 'clientes', 'notificacoes', 'agendamentos' ],
};

/**
 * Checks if a user with a given role has permission to access a path.
 * @param employee The employee object, containing role and custom permissions.
 * @param path The path to check.
 * @returns `true` if the user has permission, `false` otherwise.
 */
export const hasPermission = (employee: Employee | null, path: string): boolean => {
  // Allow access to store selection and creation pages regardless of role, as long as user is logged in.
  if (path === '/selecionar-loja' || path === '/lojas/nova') {
      return true;
  }
  
  if (!employee) {
    // If user has an email of athosguariza, they are a super admin and should have access to everything.
    // This is a temporary solution until a proper role system is in place.
    // This part of the logic is weak because it depends on the useAuth hook, which is not available here.
    // The check for super admin should be done at a higher level, for example in the layout.
    // For now, if there is no employee object, we deny access to protected routes.
    return false;
  }

  const { role, customPermissions } = employee;
  const pathPrefix = '/' + path.split('/')[1];
  const requiredPermission = PATH_TO_PERMISSION_KEY[pathPrefix];

  if (!requiredPermission) {
      return true; // Or false, depending on desired behavior for unknown routes
  }

  // Gerente has god-mode.
  if (role === 'Gerente') {
    return true;
  }
  
  // For 'Personalizado' role, check the custom permissions object
  if (role === 'Personalizado') {
    return !!customPermissions?.[requiredPermission];
  }

  // For standard roles, check the predefined PERMISSIONS object
  const allowedPermissions = PERMISSIONS[role] || [];
  return allowedPermissions.includes(requiredPermission);
};
