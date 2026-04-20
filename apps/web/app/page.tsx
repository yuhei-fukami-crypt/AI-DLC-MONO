import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function RootPage() {
  const cookieStore = await cookies();
  const isLoggedIn = cookieStore.get("philosykos_logged_in")?.value === "1";

  redirect(isLoggedIn ? "/issues" : "/login");
}
