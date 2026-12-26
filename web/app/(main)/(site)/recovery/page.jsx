import { Icon } from "@/components/Icon";
import { RecoveryForm } from "@/components/RecoveryForm";

export const metadata = {
  title: "Recovery help after a scam",
  description: "Lost money, an ID or an account in Nepal? We prepare your reports and claims with you. The first look is free.",
};

export default function RecoveryPage() {
  return (
    <div className="page" data-name="recovery">
      <section className="content recovery" id="recovery" aria-labelledby="recovery-title">
        <h1 id="recovery-title" tabIndex={-1}>
          Recovery help after a scam
        </h1>
        <p className="intro">
          Lost money, an ID or an account? We prepare your reports and claims, send them to the right office with you, and follow up until you have an answer. This is our paid service. The first look is free.
        </p>
        <p className="recovery-urgent"><Icon name="siren-fill" /><span><b>Money sent today?</b> Call <a href="tel:1247">1247</a> and your bank before you write to us. Only they can stop a payment.</span></p>
        <RecoveryForm />
        <div className="recovery-terms">
          <div>
            <h2>What you pay</h2>
            <ol>
              <li><b>First look: free</b>We read your case and tell you honestly if we can help.</li>
              <li><b>Then one fixed price, in writing</b>You see the price and the work it covers before you decide.</li>
              <li><b>Pay after the work</b>You pay when the agreed work is done, never before we start.</li>
            </ol>
          </div>
          <div>
            <h2>What we will never do</h2>
            <ul>
              <li><b>Promise your money back</b>The bank, the police or a court decides that. Anyone who promises it is lying.</li>
              <li><b>Ask for your OTP, PIN or password</b>We also never ask to control your phone or computer.</li>
              <li><b>Contact you first</b>Scammers often return as “recovery agents”. We only reply to people who wrote to us.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
