import {
  Bell,
  Bot,
  CalendarDays,
  FileSpreadsheet,
  FileText,
  Inbox,
  LayoutDashboard,
  Settings,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

/** Fonte única da navegação principal, usada pela sidebar e pelo menu mobile. */
export const navGroups: NavGroup[] = [
  {
    label: "Carteira",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/clients", label: "Clientes", icon: Users },
      { href: "/contracts", label: "Contratos", icon: FileText },
    ],
  },
  {
    label: "Operação",
    items: [
      { href: "/reminders", label: "Lembretes", icon: Bell },
      { href: "/calendar", label: "Calendário", icon: CalendarDays },
      { href: "/notifications", label: "Notificações", icon: Inbox },
      { href: "/trash", label: "Lixeira", icon: Trash2 },
    ],
  },
  {
    label: "Sistemas",
    items: [
      { href: "/assistant", label: "Raysse Bot", icon: Bot },
      { href: "/spreadsheet", label: "Planilha", icon: FileSpreadsheet },
      { href: "/settings", label: "Configurações", icon: Settings },
    ],
  },
];

export function isNavItemActive(pathname: string | null, href: string) {
  return pathname === href || Boolean(pathname?.startsWith(`${href}/`));
}
