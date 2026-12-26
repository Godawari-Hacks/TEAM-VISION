export function Calls() {
  return (
    <section className="content" id="call" aria-labelledby="call-title">
      <h2 id="call-title">Who you can call</h2>
      <ul className="numbers">
        <li><a href="tel:100">100</a><b>Police</b><span>When you are in danger</span></li>
        <li><a href="tel:16600141516">16600141516</a><b>Cyber Bureau</b><span>Toll-free. Or <a href="tel:+97715319044">01-5319044</a>, day and night</span></li>
        <li><a href="tel:1145">1145</a><b>Women's helpline</b><span>Free, day and night</span></li>
        <li><a href="tel:1098">1098</a><b>Child helpline</b><span>Every day from 8 am</span></li>
        <li><a href="tel:1166">1166</a><b>Suicide prevention</b><span>If you think about hurting yourself</span></li>
      </ul>
      <p className="source">Checked on 26 December 2026 against pages from the <a href="https://cyberbureau.nepalpolice.gov.np/" target="_blank" rel="noopener noreferrer">Cyber Bureau</a>, the <a href="https://nwchelpline.gov.np/" target="_blank" rel="noopener noreferrer">National Women Commission</a>, <a href="https://childhelplineinternational.org/nepal-child-helpline-nepal-1098/" target="_blank" rel="noopener noreferrer">Child Helpline International</a> and <a href="https://nepal.un.org/en/node/241003" target="_blank" rel="noopener noreferrer">UN Nepal</a>.</p>

      <div className="notes">
        <div>
          <h3>Helping someone else?</h3>
          <p>Believe them. Do not ask to see the video, and never forward it. Sit with them while they save proof and make the calls. Let them decide who else is told.</p>
        </div>
        <div>
          <h3>What nobody can promise</h3>
          <p>No service can remove every copy, above all in private chats. Reporting early gives the best chance. Anyone who asks for money to delete a video for certain may be a second scammer.</p>
        </div>
      </div>
    </section>
  );
}
