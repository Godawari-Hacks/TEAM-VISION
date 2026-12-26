import { Checker } from "@/components/Checker";
import { HeroVisual } from "@/components/HeroVisual";
import { History } from "@/components/History";

export const metadata = {
  title: "Scam Analyzer",
  description: "Check a message, link, video, picture or email for scam warning signs, free. Messages and links stay on your device.",
};

export default function AnalyzerPage() {
  return (
    <div className="page" data-name="analyzer">
      <section className="hero" id="analyzer" aria-labelledby="page-title">
        <div className="hero-copy">
          <h1 id="page-title" tabIndex={-1}>
            Scam <span>Analyzer</span>
          </h1>
          <p className="lead">Check a message, link or video for scam warning signs, free.</p>
          <p className="sub">Messages and links are checked on your device. No result can prove that something is safe.</p>
          <Checker />
        </div>
        <HeroVisual />
      </section>
      <div className="lower">
        <History />
      </div>
    </div>
  );
}
