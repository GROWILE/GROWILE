import AdSpace from "../../../../packages/ui/src/AdSpace";
import Divider from "../../../../packages/ui/src/Divider";
import FAQ from "../../../../packages/ui/src/FAQ";
import Footer from "../../../../packages/ui/src/Footer";
import H2Section from "../../../../packages/ui/src/H2Section";
import Hero from "../../../../packages/ui/src/Hero";
import PageMeta from "../../../../packages/ui/src/PageMeta";
import AllImageTools from "./AllImageTools";
import ImageNavBar from "./NavBar";

const imageSeoBlocks = [
  {
    heading: "Free Online Image Tools",
    description:
      "Compress, resize, convert, and edit images with Growile Image. Find the right tool for common image formats and everyday image adjustments.",
  },
  {
    heading: "Simple Image Editing in Your Browser",
    description:
      "Use Growile Image tools directly in your browser without installing desktop software. Available tools are clearly marked, and new image tools will be added over time.",
  },
];

const imageFaqs = [
  {
    question: "Which image tools are available now?",
    answer:
      "Browse the image tools catalog to see currently available tools and tools coming soon.",
  },
  {
    question: "How do I find a specific image tool?",
    answer:
      "Use the search box or choose a category to filter the image tools list.",
  },
  {
    question: "Are the image tools free to use?",
    answer:
      "Growile Image tools are designed to be available online for free. Each tool's availability is shown in the tools list.",
  },
];

const imageFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: imageFaqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

const imageContentSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "Free Online Image Tools",
  hasPart: imageSeoBlocks.map((block) => ({
    "@type": "WebPageElement",
    name: block.heading,
    text: block.description,
  })),
};

export default function Home() {
  return (
    <>
      <PageMeta
        title="Free Online Image Tools - Compress & Convert | Growile"
        description="Explore free online image tools to compress, resize, convert, and edit images with Growile."
        canonicalPath="/image"
      />
      <ImageNavBar />
      <Hero
        kicker="Growile Image"
        title="Free Online Image Tools"
        subtitle="Compress, resize, convert, and edit your images with simple tools that work right in your browser. Choose a tool below to get started."
        ctaText="Explore Image Tools"
        ctaHref="#all-image-tools-title"
      />
      <AllImageTools />
      <Divider />
      <H2Section blocks={imageSeoBlocks} />
      <Divider />
      <FAQ heading="Frequently Asked Questions" faqs={imageFaqs} />
      <Divider />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(imageContentSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(imageFaqSchema) }}
      />
      <Footer />
      <AdSpace className="footer-bottom-ad-space" />
    </>
  );
}
