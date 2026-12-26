import "../styles/main.css";
import { AccountProvider } from "@/components/AccountProvider";
import { RouteFocus } from "@/components/RouteFocus";

export const metadata = {
  title: { default: "ScamShield: check messages and links for scams", template: "%s | ScamShield" },
  description:
    "Check a suspicious message, screenshot, link or video for scam warning signs and signs of AI. Scam hotline and next steps for Nepal.",
  openGraph: {
    title: "ScamShield Scam Analyzer",
    description: "Paste a suspicious message or link and see the scam warning signs.",
    type: "website",
  },
};

export const viewport = { colorScheme: "dark", themeColor: "#030a1c" };

// Each page used to be a part of one address, such as /#recovery. Those old links still open the right page.
const OLD_LINKS = `(() => {
  const name = location.hash.slice(1);
  if (location.pathname !== "/" || !name || name === "home") return;
  const pages = ["library", "recovery", "mentors", "features", "about", "admin"];
  location.replace(name === "contact" ? "/about#contact" : "/" + (pages.includes(name) ? name : "analyzer"));
})();`;

export default function MainLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: OLD_LINKS }} />
        <link rel="preload" href="/fonts/rajdhani-700-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <AccountProvider>{children}</AccountProvider>
        <RouteFocus />
      </body>
    </html>
  );
}
