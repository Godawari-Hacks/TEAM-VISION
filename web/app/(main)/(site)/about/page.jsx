import { Icon } from "@/components/Icon";

export const metadata = {
  title: "About ScamShield",
  description: "ScamShield is an early project that helps people in Nepal spot scams and act fast after one. How the checks work and how to contact us.",
};

export default function AboutPage() {
  return (
    <div className="page" data-name="about">
      <section className="content" id="about" aria-labelledby="about-title">
        <div className="about-split">
          <div>
            <h1 id="about-title" tabIndex={-1}>About ScamShield</h1>
            <p className="intro">ScamShield is an early project that helps people in Nepal spot scams and act fast after one.</p>
            <dl className="library">
              <div><dt>Messages and links</dt><dd>We check them against a list of known warning signs.</dd></div>
              <div><dt>Videos</dt><dd>An AI detector looks for AI-made pictures. It does not check the voice.</dd></div>
              <div><dt>Mistakes</dt><dd>Both checks can be wrong. A face swapped onto a real video is the hardest to catch.</dd></div>
              <div id="contact"><dt>Contact</dt><dd className="contact-ways"><a href="mailto:bistasuman820@gmail.com"><Icon name="envelope-simple-fill" />bistasuman820@gmail.com</a><a href="tel:+9779815304368"><Icon name="phone-fill" />9815304368</a></dd></div>
            </dl>
          </div>
        <aside className="nepal">
          <svg className="chip" viewBox="0 0 600 410" role="img" aria-label="Messages, links, emails, videos, images and files run along circuit lines into the ScamShield chip">
            <g className="chip-spare"><path d="M270 125V82L238 50V24" /><path d="M300 125V36" /><path d="M330 125V82L362 50V24" /><path d="M270 275V318L238 350V376" /><path d="M300 275V364" /><path d="M330 275V318L362 350V376" /><circle cx={238} cy={24} r={6} /><circle cx={300} cy={36} r={6} /><circle cx={362} cy={24} r={6} /><circle cx={238} cy={376} r={6} /><circle cx={300} cy={364} r={6} /><circle cx={362} cy={376} r={6} /></g>
            <g className="chip-wires"><path d="M114 70H118L208 160H225" pathLength={100} /><path d="M114 200H225" pathLength={100} /><path d="M114 330H118L208 240H225" pathLength={100} /><path d="M486 70H482L392 160H375" pathLength={100} /><path d="M486 200H375" pathLength={100} /><path d="M486 330H482L392 240H375" pathLength={100} /></g>
            <g className="chip-pulses"><path d="M114 70H118L208 160H225" pathLength={100} /><path d="M114 200H225" pathLength={100} /><path d="M114 330H118L208 240H225" pathLength={100} /><path d="M486 70H482L392 160H375" pathLength={100} /><path d="M486 200H375" pathLength={100} /><path d="M486 330H482L392 240H375" pathLength={100} /></g>
            <rect className="chip-body" x={225} y={125} width={150} height={150} rx={22} />
            <rect className="chip-core" x={243} y={143} width={114} height={114} rx={14} />
            <use href="/assets/icons.svg#scamshield-mark" x={256} y={155} width={88} height={88} />
            <g className="chip-nodes">
              <g><rect x={46} y={36} width={68} height={68} rx={16} /><use href="/assets/icons.svg#chat-circle-dots-fill" x={63} y={53} width={34} height={34} /><text x={80} y={127}>Message</text></g>
              <g><rect x={46} y={166} width={68} height={68} rx={16} /><use href="/assets/icons.svg#link-bold" x={63} y={183} width={34} height={34} /><text x={80} y={257}>Link</text></g>
              <g><rect x={46} y={296} width={68} height={68} rx={16} /><use href="/assets/icons.svg#envelope-simple-fill" x={63} y={313} width={34} height={34} /><text x={80} y={387}>Email</text></g>
              <g><rect x={486} y={36} width={68} height={68} rx={16} /><use href="/assets/icons.svg#video-camera-fill" x={503} y={53} width={34} height={34} /><text x={520} y={127}>Video</text></g>
              <g><rect x={486} y={166} width={68} height={68} rx={16} /><use href="/assets/icons.svg#image-fill" x={503} y={183} width={34} height={34} /><text x={520} y={257}>Image</text></g>
              <g><rect x={486} y={296} width={68} height={68} rx={16} /><use href="/assets/icons.svg#file-text-fill" x={503} y={313} width={34} height={34} /><text x={520} y={387}>File</text></g>
            </g>
          </svg>
          <div>
            <img className="flag" src="/assets/np.svg" width={48} height={36} alt="Flag of Nepal" />
            <h2>A Safer Nepal Together</h2>
            <p>Fight cybercrime. Report online fraud on <a href="tel:1247">1247</a>.</p>
          </div>
        </aside>
        </div>
      </section>
    </div>
  );
}
