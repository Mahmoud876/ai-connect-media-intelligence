import { hostile } from "../../../../lib/dataset";
import { rejectOrigin } from "../../../same-origin";
import { serve } from "../../../serve-tools";

const post = serve(hostile);
export const POST = (request: Request) => rejectOrigin(request) ?? post(request);
