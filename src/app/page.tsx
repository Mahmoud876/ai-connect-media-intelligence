import { preload } from "react-dom";
import { Workspace } from "@/components/workspace";
import { library } from "@/lib/library";

export default function Page() {
  // The stylesheet asks for the illustrations only after it has loaded.
  preload("/synthetic.webp", { as: "image" });
  return <Workspace sources={library} />;
}
