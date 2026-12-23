import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { isOwnerSession, OWNER_COOKIE } from "../one-sheet-auth";
import { currentSheet, publicPublication } from "../one-sheet-store";
import OneSheetAdmin from "./upload";

export const dynamic = "force-dynamic";
export const metadata = { title: "One-Sheet Publisher | Stadium Ops", robots: { index:false,follow:false } };
export default async function Page() {
  const owner = isOwnerSession((await cookies()).get(OWNER_COOKIE)?.value);
  if (!owner) redirect("/admin");
  const publication = publicPublication(await currentSheet().catch(() => null));
  return <OneSheetAdmin owner={owner} current={publication} />;
}
