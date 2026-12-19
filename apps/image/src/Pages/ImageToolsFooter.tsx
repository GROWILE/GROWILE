import ToolsFooter from "../../../../packages/ui/src/toolsUi/toolsFooter";
import {
  imageToolCategories,
  imageTools,
  type ImageToolCategory,
} from "../config/imageTools";

export default function ImageToolsFooter() {
  const categories = imageToolCategories
    .filter((category): category is ImageToolCategory => category !== "All")
    .map((category) => ({
      title: category,
      tools: imageTools
        .filter((tool) => tool.visible !== false && tool.category === category)
        .map((tool) => ({
          label: tool.title,
          href: tool.href,
          disabled: !tool.available,
        })),
    }));

  return (
    <ToolsFooter
      categories={categories}
      ariaLabel="Image tools"
    />
  );
}
