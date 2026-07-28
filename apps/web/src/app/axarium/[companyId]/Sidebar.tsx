"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  CheckSquare,
  Users,
  FolderOpen,
  Target,
  Clock,
  FileText,
  BookOpen,
  DollarSign,
  Activity,
  Settings,
  Building2,
  ChevronLeft,
  Network,
  ShieldCheck,
  Play,
} from "lucide-react";

interface SidebarProps {
  companyId: string;
  companyName: string;
  issuePrefix: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

function NavLink({ href, icon, label }: NavItem) {
  const pathname = usePathname();
  const active = pathname === href || (href !== `/axarium/${href.split("/")[2]}` && pathname.startsWith(href));

  return (
    <Link
      href={href}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.625rem",
        padding: "0.375rem 0.75rem",
        borderRadius: 6,
        textDecoration: "none",
        color: active ? "#111827" : "#4b5563",
        background: active ? "#f3f4f6" : "transparent",
        fontWeight: active ? 500 : 400,
        fontSize: "0.85rem",
        transition: "background 0.1s",
      }}
    >
      {icon}
      {label}
    </Link>
  );
}

export function AxariumSidebar({ companyId, companyName, issuePrefix }: SidebarProps) {
  const base = `/axarium/${companyId}`;

  const navItems: NavItem[] = [
    { label: "Dashboard", href: base, icon: <LayoutDashboard size={16} /> },
    { label: "Tasks", href: `${base}/tasks`, icon: <CheckSquare size={16} /> },
    { label: "Agents", href: `${base}/agents`, icon: <Users size={16} /> },
    { label: "Runs", href: `${base}/runs`, icon: <Play size={16} /> },
    { label: "Organization", href: `${base}/org`, icon: <Network size={16} /> },
    { label: "Projects", href: `${base}/projects`, icon: <FolderOpen size={16} /> },
    { label: "Goals", href: `${base}/goals`, icon: <Target size={16} /> },
    { label: "Routines", href: `${base}/routines`, icon: <Clock size={16} /> },
    { label: "Artifacts", href: `${base}/artifacts`, icon: <FileText size={16} /> },
    { label: "Skills", href: `${base}/skills`, icon: <BookOpen size={16} /> },
    { label: "Approvals", href: `${base}/approvals`, icon: <ShieldCheck size={16} /> },
    { label: "Costs", href: `${base}/costs`, icon: <DollarSign size={16} /> },
    { label: "Activity", href: `${base}/activity`, icon: <Activity size={16} /> },
    { label: "Settings", href: `${base}/settings`, icon: <Settings size={16} /> },
  ];

  return (
    <nav
      style={{
        width: 220,
        flexShrink: 0,
        borderRight: "1px solid #e5e7eb",
        background: "#fff",
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        overflowY: "auto",
      }}
    >
      {/* Header */}
      <div style={{ height: 48, display: "flex", alignItems: "center", gap: "0.625rem", padding: "0 0.75rem", borderBottom: "1px solid #e5e7eb", flexShrink: 0 }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: "#111827", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: "0.8rem", flexShrink: 0 }}>
          {issuePrefix[0]}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: "0.85rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{companyName}</div>
          <div style={{ color: "#9ca3af", fontSize: "0.7rem" }}>{issuePrefix}</div>
        </div>
        <Link href="/axarium" title="Switch company" style={{ color: "#9ca3af", display: "flex", alignItems: "center" }}>
          <Building2 size={14} />
        </Link>
      </div>

      {/* Nav */}
      <div style={{ flex: 1, padding: "0.5rem 0.375rem", display: "flex", flexDirection: "column", gap: "0.125rem" }}>
        {navItems.map((item) => (
          <NavLink key={item.href} {...item} />
        ))}
      </div>

      {/* Footer */}
      <div style={{ padding: "0.5rem 0.75rem", borderTop: "1px solid #e5e7eb", flexShrink: 0 }}>
        <Link href="/dashboard" style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#9ca3af", fontSize: "0.78rem", textDecoration: "none" }}>
          <ChevronLeft size={14} /> HR Platform
        </Link>
      </div>
    </nav>
  );
}
