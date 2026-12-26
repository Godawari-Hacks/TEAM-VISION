import Link from "next/link";
import { Icon } from "@/components/Icon";
import { TabLink } from "@/components/ToolLinks";

export const metadata = {
  title: "Features",
  description: "Message, link, video and photo checks, a scam library, private help, recovery help, mentors and a browser extension.",
};

export default function FeaturesPage() {
  return (
    <div className="page" data-name="features">
      <section className="content" id="features" aria-labelledby="features-title">
        <h1 id="features-title" tabIndex={-1}>What ScamShield can do</h1>
        <p className="intro">Choose a tool to open its page.</p>
        <ul className="features">
          <li><Icon name="chat-circle-dots-fill" /><div><h2><TabLink tab="message">Message and link check</TabLink></h2><p>Paste a message or an address and see each warning sign we find. It stays on your device.</p></div></li>
          <li><Icon name="video-camera-fill" /><div><h2><TabLink tab="video">Video and photo check</TabLink></h2><p>Looks for signs that AI made the picture, and reads the words in a screenshot.</p></div></li>
          <li><Icon name="book-open-fill" /><div><h2><Link href="/library">Scam Library</Link></h2><p>Six common tricks and the sign that gives each one away.</p></div></li>
          <li><Icon name="lock-key-fill" /><div><h2><a href="/help">Private help</a></h2><p>Steps for your case if someone shares a fake or private video of you.</p></div></li>
          <li><Icon name="handshake-fill" /><div><h2><Link href="/recovery">Recovery help</Link></h2><p>We prepare your reports and claims with you. This is paid, and the first look is free.</p></div></li>
          <li><Icon name="chalkboard-teacher-fill" /><div><h2><Link href="/mentors">Hire a mentor</Link></h2><p>Book a person to teach you online safety, from Rs 299. Pay with eSewa.</p></div></li>
          <li><Icon name="chat-circle-dots-fill" /><div><h2>Chat assistant</h2><p>Ask a question or paste a message. The Ask for help button is on every page here.</p></div></li>
          <li><Icon name="shield-check-fill" /><div><h2>Browser protection</h2><p>Our browser extension shows a red warning before a fake wallet or bank site opens. It is new and not in the browser stores yet.</p></div></li>
        </ul>
      </section>
    </div>
  );
}
