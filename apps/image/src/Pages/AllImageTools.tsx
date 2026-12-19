import { useMemo, useState } from "react";
import ToolCard from "../../../../packages/ui/src/toolsUi/toolCard";
import {
  imageToolCardThemes,
  imageToolCategories,
  imageTools,
  type ImageToolIcon as ImageToolIconKind,
} from "../config/imageTools";
import "./AllImageTools.css";

export function ImageToolIcon({
  kind,
  color,
}: {
  kind: ImageToolIconKind;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke={color ?? "currentColor"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "crop" ? <path d="M6 3v12a3 3 0 0 0 3 3h12M3 6h12a3 3 0 0 1 3 3v12" /> :
        kind === "rotate" ? <><path d="M20 7v5h-5" /><path d="M20 12a8 8 0 1 0 2 5" /></> :
          kind === "flip" ? <><path d="M12 3v18" /><path d="m8 7-4 5 4 5M16 7l4 5-4 5" /></> :
            kind === "pdf" ? <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 15h8M8 18h6" /></> :
              kind === "resize" ? <><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /><path d="m3 3 6 6m12-6-6 6M3 21l6-6m12 6-6-6" /></> :
                              kind === "backgroundRemove" ? <><path d="M12 3v18M3 12h18" /><path d="m5 5 2 2m10 10 2 2M19 5l-2 2M7 17l-2 2" /><circle cx="12" cy="12" r="8" /></> :
                              kind === "compress" ? <><path d="M8 3H3v5m0-5 6 6m7 7 5 5m0 0v-5m0 5h-5M21 8V3h-5m5 0-6 6M3 16v5h5m-5 0 6-6" /></> :
                                <><path d="M4 7V4h3m10 0h3v3M20 17v3h-3M7 20H4v-3" /><path d="m8 16 8-8m-6 0h6v6" /></>}
    </svg>
  );
}

export default function AllImageTools() {
  const [activeCategory, setActiveCategory] = useState<(typeof imageToolCategories)[number]>("All");
  const [searchTerm, setSearchTerm] = useState("");

  const filteredTools = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return imageTools.filter((tool) => tool.visible !== false).filter((tool) => {
      const matchesCategory = activeCategory === "All" || tool.category === activeCategory;
      const matchesSearch =
        !query ||
        tool.title.toLowerCase().includes(query) ||
        tool.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchTerm]);

  return (
    <section className="all-image-tools" aria-labelledby="all-image-tools-title">
      <div className="all-image-tools-heading">
        <div>
          <p className="all-image-tools-eyebrow">Image tools</p>
          <h1 id="all-image-tools-title">All Image Tools</h1>
          <p>Choose a tool to edit, convert, or optimize your images.</p>
        </div>
        <label className="all-image-tools-search">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <span className="image-sr-only">Search image tools</span>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search tools"
          />
        </label>
      </div>

      <div className="all-image-tools-filters" aria-label="Tool categories">
        {imageToolCategories.map((category) => (
          <button
            key={category}
            type="button"
            className={activeCategory === category ? "active" : ""}
            onClick={() => setActiveCategory(category)}
            aria-pressed={activeCategory === category}
          >
            {category}
          </button>
        ))}
      </div>

      {filteredTools.length > 0 ? (
        <div className="all-image-tools-grid">
          {filteredTools.map((tool, index) => {
            const colorTheme = imageToolCardThemes[index % imageToolCardThemes.length];
            const badge = tool.available ? "🔥 Popular" : tool.popular ? "🔥 Popular · Coming soon" : "Coming soon";
            return (
              <div className="image-tool-card-wrapper" key={tool.id}>
                {tool.available ? (
                  <ToolCard
                    title={tool.title}
                    description={tool.description}
                    href={tool.href}
                    icon={<ImageToolIcon kind={tool.icon} />}
                    colorTheme={colorTheme}
                  />
                ) : (
                  <article className={`growile-toolcard variant-detailed theme-${colorTheme} image-toolcard-unavailable`}>
                    <div className="growile-toolcard-header">
                      <div className="growile-toolcard-icon"><ImageToolIcon kind={tool.icon} /></div>
                    </div>
                    <div className="growile-toolcard-content">
                      <h3 className="growile-toolcard-title">{tool.title}</h3>
                      <p className="growile-toolcard-desc">{tool.description}</p>
                    </div>
                  </article>
                )}
                <span className={`image-tool-badge${tool.popular ? " image-tool-badge-popular" : ""}`}>
                  {badge}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="all-image-tools-empty">No image tools found.</p>
      )}
    </section>
  );
}
