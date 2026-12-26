import { MentorForm } from "@/components/MentorForm";

export const metadata = {
  title: "Hire a mentor",
  description: "Book a person who teaches you online safety, from Rs 299. Pay with eSewa.",
};

export default function MentorsPage() {
  return (
    <div className="page" data-name="mentors">
      <section className="content recovery" id="mentors" aria-labelledby="mentors-title">
        <h1 id="mentors-title" tabIndex={-1}>
          Hire a mentor
        </h1>
        <p className="intro">
          Learn to stay safe online with one person who guides you. Choose a mentor and pay with eSewa.
        </p>
        <MentorForm />
        <div className="recovery-terms">
          <div>
            <h2>How paying works</h2>
            <ol>
              <li><b>Fill in the form</b>You get a booking number and our eSewa number.</li>
              <li><b>Pay with eSewa</b>Pay only the price you see here, then enter the transaction code from your receipt.</li>
              <li><b>Get your money back</b>If you paid and we cannot give you a mentor, we return the full price.</li>
            </ol>
          </div>
          <div>
            <h2>What a mentor will never do</h2>
            <ul>
              <li><b>Ask for your OTP, PIN or password</b>You type them yourself, and nobody needs to see them.</li>
              <li><b>Control your phone or computer</b>A mentor explains. You do the steps.</li>
              <li><b>Ask for extra money</b>If anyone does, stop and tell us.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
