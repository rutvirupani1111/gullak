import Auth from "@/components/owner/Auth";
export const metadata = { title: "Reset password: Gullak" };
export default function Page() {
  return <Auth mode="recover" />;
}
