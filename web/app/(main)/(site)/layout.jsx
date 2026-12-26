import { Chat } from "@/components/Chat";
import { SiteHeader } from "@/components/SiteHeader";
import { StatusWatch } from "@/components/StatusWatch";

/** The frame around every page after Enter Now: top bar, footer and chat. */
export default function SiteLayout({ children }) {
  return (
    <div className="app">
      <SiteHeader />
      <main id="main">{children}</main>
      <footer>
        <p className="footer-contact">
          Contact: <a href="mailto:bistasuman820@gmail.com">bistasuman820@gmail.com</a> or{" "}
          <a href="tel:+9779815304368">9815304368</a>
        </p>
      </footer>
      <Chat />
      <StatusWatch />
    </div>
  );
}
