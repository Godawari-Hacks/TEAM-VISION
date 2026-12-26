"use client";
import { createContext, useContext } from "react";

const Choice = createContext(null); // { what, age }, or null while every step shows.

const fits = (list, value) => !list || list.split(" ").includes(value);

/** Shows only to the people it is for. */
function Only({ as: Tag, what, age, ...rest }) {
  const choice = useContext(Choice);
  return <Tag hidden={Boolean(choice) && !(fits(what, choice.what) && fits(age, choice.age))} {...rest} />;
}

function WriteLink({ to, onWrite, children }) {
  function write(event) {
    event.preventDefault();
    onWrite(to);
  }
  return (
    <a className="step-link" href="#letter" onClick={write}>
      {children}
    </a>
  );
}

/** The list of steps. Without JavaScript all of them show. */
export function Steps({ choice, hidden, onWrite }) {
  return (
    <Choice.Provider value={choice}>
      <section className="content" id="steps" aria-labelledby="steps-title" hidden={hidden}>
        <h2 id="steps-title" tabIndex={-1}>
          What to do now
        </h2>
        <p className="intro">Go from top to bottom. You can stop and come back at any time.</p>
        <ol className="todo">
          <Only as="li" what="threat">
            <div><h3>Do not pay, and do not send anything more</h3>
            <p>Paying usually brings a new demand. You do not owe them an answer.</p></div>
          </Only>
          <Only as="li" what="threat online chats" age="adult">
            <div><h3>Save proof before it disappears</h3>
            <p>Copy the link, or write down the group and who sent it. Screenshot the account, the messages and any payment number. Note the date. Do not delete the chat yet.</p></div>
          </Only>
          <Only as="li" what="threat online chats" age="minor">
            <div><h3>Save proof, but never the video itself</h3>
            <p>Write down the link or group, the username and the date. Screenshot messages only if the video or photo is not showing. Nobody should save, copy or forward it, even as proof.</p></div>
          </Only>
          <Only as="li" what="scam">
            <div><h3>Save proof of the fake account or advert</h3>
            <p>Copy its link, take a screenshot, and write down the date and any payment number it gives.</p></div>
          </Only>
          <Only as="li" what="threat">
            <div><h3>Then block them</h3>
            <p>Once the proof is saved, block the account and set your own profiles to private. Tell one person you trust, so you are not alone with this.</p></div>
          </Only>
          <Only as="li" what="threat online chats scam">
            <div><h3>Report it in the app</h3>
            <Only as="p" what="threat">Report the account that threatens you, and the messages it sent.</Only>
            <Only as="p" what="online chats">Press Report on the post or message and choose sexual or private content. Friends can report it too, without sharing it.</Only>
            <Only as="p" what="scam">Press Report on the account or advert and say it pretends to be you.</Only></div>
            <WriteLink to="app" onWrite={onWrite}>Write my report</WriteLink>
          </Only>
          <Only as="li" what="threat online chats" age="adult">
            <div><h3>Stop copies with StopNCII</h3>
            <p>This free service makes a digital fingerprint of the video on your own device. The video is not sent. Facebook, Instagram, TikTok, YouTube, Snapchat and others can use it to find copies. Write down your case number and PIN.</p>
            <p className="limit">You need the file, and the person shown must open the case. It cannot see inside most chat apps, and an edited copy can slip through.</p></div>
            <a className="step-link" href="https://stopncii.org/create-your-case/" target="_blank" rel="noopener noreferrer">Open StopNCII</a>
          </Only>
          <Only as="li" what="threat online chats" age="minor">
            <div><h3>Stop copies with Take It Down</h3>
            <p>This free service for under-18s makes a digital fingerprint on your own device. The video is not sent. Facebook, Instagram, TikTok, YouTube, Snapchat and others can use it to find copies.</p>
            <p className="limit">Use it only if the file is already on your device. Do not download it for this. The site does not say if it takes AI-made videos, so go to the police as well.</p></div>
            <a className="step-link" href="https://takeitdown.ncmec.org/" target="_blank" rel="noopener noreferrer">Open Take It Down</a>
          </Only>
          <Only as="li" what="online">
            <div><h3>Take it out of Google Search</h3>
            <p>Google can remove real or fake sexual content of you from its results. The website itself still has it, so report it there too.</p></div>
            <a className="step-link" href="https://support.google.com/websearch/answer/6302812" target="_blank" rel="noopener noreferrer">Open Google's guide</a>
          </Only>
          <Only as="li" what="scam">
            <div><h3>Warn the people who know you</h3>
            <p>Tell family and friends the account is fake. If anyone sent money, they should call <a href="tel:1247">1247</a> and their bank now.</p></div>
          </Only>
          <Only as="li" what="threat online chats scam">
            <div><h3>Tell the police</h3>
            <Only as="p" age="adult">Go to the nearest police office or the Cyber Bureau in Bhotahiti, Kathmandu. If you cannot go, email the form to <a href="mailto:cyberbureau@nepalpolice.gov.np">cyberbureau@nepalpolice.gov.np</a>. Take a copy of your citizenship, national ID or passport, the links and clear screenshots.</Only>
            <Only as="p" age="minor">Go with an adult you trust to the nearest police office or the Cyber Bureau in Bhotahiti, Kathmandu. Take a birth certificate and the links. Say the person is under 18, and ask how to hand over proof before you send anything.</Only></div>
            <div className="step-links">
              <WriteLink to="police" onWrite={onWrite}>Write my complaint</WriteLink>
              <Only as="a" className="step-link" what="threat online chats" href="https://cyberbureau.nepalpolice.gov.np/media/filer_public/f7/a8/f7a86316-91f8-482c-acc1-098b1be6e0a1/cyber-complaint-form_2083_02_04.pdf" target="_blank" rel="noopener noreferrer">Police form (PDF, Nepali)</Only>
              <Only as="a" className="step-link" what="scam" href="https://cyberbureau.nepalpolice.gov.np/media/filer_public/b7/f1/b7f16a77-26c9-48a5-b4ec-ab8e005fd335/fake-or-hacked-ccb_2083_02_04.pdf" target="_blank" rel="noopener noreferrer">Police form (PDF, Nepali)</Only>
            </div>
          </Only>
          <Only as="li" what="threat online chats" age="adult">
            <div><h3>Talk to someone today</h3>
            <p>Women can call 1145 for free, day and night, about legal help, counselling or a safe place. If you have thoughts of hurting yourself, call <a href="tel:1166">1166</a> or go to someone you trust now.</p></div>
            <a className="step-link" href="tel:1145">Call 1145</a>
          </Only>
          <Only as="li" what="threat online chats scam" age="minor">
            <div><h3>Talk to someone today</h3>
            <p>The child helpline answers every day from 8 in the morning. You are not in trouble. If you have thoughts of hurting yourself, call <a href="tel:1166">1166</a> or go to an adult you trust now.</p></div>
            <a className="step-link" href="tel:1098">Call 1098</a>
          </Only>
        </ol>
      </section>
    </Choice.Provider>
  );
}
