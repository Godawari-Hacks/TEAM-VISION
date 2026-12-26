import { HelpPage } from "@/components/help/HelpPage";

// The address and the tab name say nothing about the subject, in case someone else sees the screen.
export const metadata = {
  title: "Help | ScamShield",
  description:
    "Private steps for Nepal: what to do when a fake or private video of you is shared, or someone threatens to share it.",
  referrer: "no-referrer",
};

export default function Page() {
  return <HelpPage />;
}
