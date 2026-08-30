import { redirect } from "next/navigation";

export default function MonitoringPage() {
  redirect("/control-room#search-terms");
}
