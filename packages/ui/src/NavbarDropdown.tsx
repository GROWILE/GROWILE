// Renders a navigation menu with grouped links.
import type { ReactNode } from "react";
import "./NavbarDropdown.css";

export type NavbarLink = {
  label: string;
  href: string;
  icon?: ReactNode;
  colorTheme?: "blue" | "orange" | "green" | "purple" | "teal";
  disabled?: boolean;
  statusLabel?: string;
};

export type NavbarLinkGroup = {
  label: string;
  icon?: ReactNode;
  items: NavbarLink[];
};

export type NavbarDropdownProps = {
  label: string;
  items: NavbarLink[];
  groups?: NavbarLinkGroup[];
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggle: () => void;
  onItemSelect: () => void;
};

// Renders the navbar dropdown interface.
export default function NavbarDropdown({
  label,
  items,
  isOpen,
  onOpen,
  onClose,
  onToggle,
  onItemSelect,
  groups,
}: NavbarDropdownProps) {
  const hasGroups = Boolean(groups?.length);
  const menuClassName = `navbar-dropdown-menu ${
    hasGroups || items.length > 10 ? "navbar-dropdown-menu-wide" : ""
  }`.trim();
  const renderItem = (item: NavbarLink) => {
    const className = `navbar-dropdown-item ${item.colorTheme ? `theme-${item.colorTheme}` : ""} ${
      item.disabled ? "navbar-dropdown-item-disabled" : ""
    }`.trim();
    const content = (
      <>
        {item.colorTheme ? (
          <span className="navbar-dropdown-product-icon">{item.icon}</span>
        ) : (
          item.icon
        )}
        <span className="navbar-dropdown-item-label">{item.label}</span>
        {item.statusLabel && (
          <span className="navbar-dropdown-item-status">{item.statusLabel}</span>
        )}
      </>
    );

    if (item.disabled) {
      return (
        <span key={item.label} className={className} aria-disabled="true">
          {content}
        </span>
      );
    }

    return (
      <a
        key={item.label}
        href={item.href}
        className={className}
        onClick={onItemSelect}
      >
        {content}
      </a>
    );
  };

  return (
    <div
      className="navbar-dropdown"
      onMouseEnter={onOpen}
      onMouseLeave={onClose}
    >
      <button
        className="navbar-link navbar-dropdown-trigger"
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        {label}
        <span className={`navbar-arrow ${isOpen ? "open" : ""}`}>▾</span>
      </button>

      {isOpen && (
        <div className={menuClassName}>
          {hasGroups
            ? groups?.map(/* Builds a value for each item in the collection. */ (group) => (
                <div className="navbar-dropdown-group" key={group.label}>
                  <h3 className="navbar-dropdown-group-title">
                    {group.icon}
                    {group.label}
                  </h3>
                  {group.items.map(renderItem)}
                </div>
              ))
            : items.map(renderItem)}
        </div>
      )}
    </div>
  );
}
