import logo from "../../../../packages/ui/assets/growile-logo.svg";
import Navbar from "../../../../packages/ui/src/Navbar";
import { getProductNavigationLinks } from "../../../../packages/ui/src/productNavigation";
import { imageToolCategories, imageTools, type ImageToolCategory } from "../config/imageTools";
import { ImageToolIcon } from "./AllImageTools";
import ImageBreadcrumb from "./ImageBreadcrumb";

const categoryIcons: Record<ImageToolCategory, Parameters<typeof ImageToolIcon>[0]["kind"]> = {
  Conversion: "convert",
  Edit: "crop",
  Compression: "compress",
};

const toolIconColors = [
  "var(--color-tool-blue)",
  "var(--color-tool-orange)",
  "var(--color-tool-green)",
  "var(--color-tool-purple)",
] as const;

const imageNavToolGroups = imageToolCategories
  .filter((category): category is ImageToolCategory => category !== "All")
  .map((category, categoryIndex) => ({
    label: category,
    icon: (
      <ImageToolIcon
        kind={categoryIcons[category]}
        color={toolIconColors[categoryIndex % toolIconColors.length]}
      />
    ),
    items: imageTools
      .filter((tool) => tool.visible !== false && tool.category === category)
      .map((tool) => {
        const toolIndex = imageTools.indexOf(tool);
        return {
          label: tool.title,
          href: tool.href,
          icon: (
            <ImageToolIcon
              kind={tool.icon}
              color={toolIconColors[toolIndex % toolIconColors.length]}
            />
          ),
          disabled: !tool.available,
        };
      }),
  }));

export default function ImageNavBar() {
  return (
    <>
      <Navbar
        logoAlt="Growile Image tools"
        logoSrc={logo}
        products={{
          label: "Products",
          items: getProductNavigationLinks("/invoice"),
        }}
        tools={{
          label: "All Tools",
          items: [],
          groups: imageNavToolGroups,
        }}
      />
      <ImageBreadcrumb />
    </>
  );
}
