import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ExampleLink } from "@/components/ToolLinks";

export const metadata = {
  title: "Scam Library",
  description: "Six common scam tricks in Nepal, with an example message for each, how to spot it and what to do.",
};

const TRICKS = [
  {
    id: "otp",
    icon: "key-fill",
    name: "OTP and PIN theft",
    source: "SMS from an unknown number",
    message: "Your eSewa account will be blocked today. Share the OTP we sent you to keep it open.",
    spot: "They ask for your code. A real bank or wallet never does.",
    todo: "Never share an OTP or PIN, even if the caller knows your name.",
  },
  {
    id: "link",
    icon: "link-bold",
    name: "Phishing links",
    source: "SMS from an unknown number",
    message: "Dear customer, update your KYC now: http://esewa-verify.example/login",
    spot: "The link looks like a known site, but has extra words or a changed spelling.",
    todo: "Do not tap it. Open the app or type the address yourself.",
  },
  {
    id: "prize",
    icon: "gift-fill",
    name: "Prize and lottery",
    source: "WhatsApp from an unknown number",
    message: "Congratulations! You won Rs 5,00,000 in our lucky draw. Pay a processing fee of Rs 2,500 to claim it.",
    spot: "You “won” something you never entered, and must pay first.",
    todo: "Pay nothing. Real prizes do not ask for money.",
  },
  {
    id: "job",
    icon: "money-wavy-fill",
    name: "Fake job offers",
    source: "Telegram from an unknown number",
    message: "Part-time job! Earn Rs 5,000 per day from home. Pay the Rs 1,000 registration fee to start.",
    spot: "High daily pay for easy work, then a registration or training fee.",
    todo: "Do not pay to get a job. Call the company on its official number.",
  },
  {
    id: "parcel",
    icon: "file-text-fill",
    name: "Delivery and customs fees",
    source: "SMS from an unknown number",
    message: "Your parcel is held at customs. Pay the Rs 350 delivery fee within 24 hours: http://parcel-fee.example/pay",
    spot: "A parcel is “held” until you pay through a link.",
    todo: "Ask the courier on its official number. Do not use the link.",
  },
  {
    id: "family",
    icon: "phone-fill",
    name: "Relative in trouble",
    source: "WhatsApp from an unknown number",
    message: "Hi mum, this is my new number. I am in trouble. Send Rs 20,000 now and don’t tell dad.",
    spot: "A new number or a familiar voice needs money fast and in secret. Voices can be copied.",
    todo: "Hang up and call back on the number you already know.",
  },
];

export default function LibraryPage() {
  return (
    <div className="page" data-name="library">
      <section className="content" id="library" aria-labelledby="library-title">
        <h1 id="library-title" tabIndex={-1}>
          Scam Library
        </h1>
        <p className="intro">Six common scam tricks, with an example message for each.</p>
        <ul className="tricks">
          {TRICKS.map((trick) => (
            <Trick key={trick.id} {...trick} />
          ))}
        </ul>
        <p className="page-next">
          Got a message like one of these?{" "}
          <Link className="primary" href="/analyzer">
            Check a message
          </Link>
        </p>
      </section>
    </div>
  );
}

function Trick({ id, icon, name, source, message, spot, todo }) {
  return (
    <li className="panel trick">
      <h2 id={`trick-${id}`}>
        <Icon name={icon} />
        {name}
      </h2>
      <figure className="trick-message">
        <figcaption>{source}</figcaption>
        <blockquote>{message}</blockquote>
      </figure>
      <dl>
        <div>
          <dt>How to spot it</dt>
          <dd>{spot}</dd>
        </div>
        <div className="trick-do">
          <dt>What to do</dt>
          <dd>{todo}</dd>
        </div>
      </dl>
      <ExampleLink message={message} about={`trick-${id}`} />
    </li>
  );
}
