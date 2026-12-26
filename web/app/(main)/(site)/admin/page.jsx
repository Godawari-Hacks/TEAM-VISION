import { Admin } from "@/components/Admin";

export const metadata = {
  title: "Admin",
  description: "Requests, payments and accounts, for the owner of ScamShield.",
  robots: { index: false },
};

export default function AdminPage() {
  return (
    <div className="page" data-name="admin">
      <Admin />
    </div>
  );
}
