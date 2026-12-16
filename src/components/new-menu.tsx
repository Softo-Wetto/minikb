"use client";

import Link from "@/components/app-link";
import { Building2, FilePlus2, Plus, Server } from "lucide-react";
import Dropdown from "@/components/dropdown";

export default function NewMenu({
  variant = "button",
  align = "end",
}: {
  variant?: "button" | "icon";
  align?: "start" | "end";
}) {
  return (
    <Dropdown
      label="Create new"
      align={align}
      menuClassName="w-48"
      buttonClassName={
        variant === "icon" ? "btn btn-ghost btn-icon btn-sm" : "btn btn-primary"
      }
      buttonContent={
        variant === "icon" ? (
          <Plus />
        ) : (
          <>
            <Plus />
            New
          </>
        )
      }
    >
      {(close) => (
        <>
          <Link href="/articles/new" role="menuitem" className="menu-item" onClick={close}>
            <FilePlus2 />
            Article
          </Link>
          <Link href="/assets/new" role="menuitem" className="menu-item" onClick={close}>
            <Server />
            Asset
          </Link>
          <Link href="/companies/new" role="menuitem" className="menu-item" onClick={close}>
            <Building2 />
            Client
          </Link>
        </>
      )}
    </Dropdown>
  );
}
