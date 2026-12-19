import { createElement } from "react";
import DocumentIcon from "./DocumentIcon";
import type { NavbarLink } from "./NavbarDropdown";

export function getProductNavigationLinks(invoiceHref: string): NavbarLink[] {
  return [
    {
      label: "PDF",
      href: "/pdf",
      icon: createElement(DocumentIcon, { label: "PDF" }),
      colorTheme: "blue",
    },
    {
      label: "Invoice",
      href: invoiceHref,
      icon: createElement(DocumentIcon),
      colorTheme: "orange",
    },
    {
      label: "Image",
      href: "/image",
      icon: createElement("svg", {
        className: "product-icon",
        viewBox: "0 0 24 24",
        "aria-hidden": true,
        focusable: false,
        children: [
          createElement("rect", { key: "frame", x: 3, y: 4, width: 18, height: 16, rx: 2 }),
          createElement("circle", { key: "sun", cx: 9, cy: 10, r: 1.5 }),
          createElement("path", { key: "mountain", d: "m5 18 5-5 3 3 2-2 4 4" }),
        ],
      }),
      colorTheme: "green",
    },
  ];
}
