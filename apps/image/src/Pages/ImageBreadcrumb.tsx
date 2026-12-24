import Breadcrumb from "../../../../packages/ui/src/Breadcrumb";
import BreadcrumbSchema from "../../../../packages/ui/src/BreadcrumbSchema";
import { imageTools } from "../config/imageTools";

const siteUrl = "https://growile.com";

export default function ImageBreadcrumb() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/image";
  const currentTool = imageTools.find(
    (tool) => tool.href === path || tool.href.replace("/image", "") === path,
  );
  const items = [
    { label: "Home", href: "/" },
    { label: "Image Tools", href: "/image" },
    ...(currentTool ? [{ label: currentTool.title, href: currentTool.href }] : []),
  ];

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: `${siteUrl}/` },
          { name: "Image Tools", url: `${siteUrl}/image` },
          ...(currentTool
            ? [{ name: currentTool.title, url: `${siteUrl}${currentTool.href}` }]
            : []),
        ]}
      />
      <Breadcrumb items={items} />
    </>
  );
}
