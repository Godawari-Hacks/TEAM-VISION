import "../styles/private.css";

// This page loads nothing from the rest of the site: no account, no chat, no saved checks.
export const viewport = { colorScheme: "dark", themeColor: "#030a1c" };

export default function PrivateLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preload" href="/fonts/lato-700-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
