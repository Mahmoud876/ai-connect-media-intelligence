import { Workspace } from "@/components/workspace";
import { library } from "@/lib/library";

export default function Page() {
  return <Workspace sources={library} />;
}
