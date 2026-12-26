import { receivePicture } from "@/lib/admin/pictures";
import { getContentAdmin } from "@/lib/host/session";

// Stores a photo from the Host's device and returns the URL a template can point at.
export async function POST(request: Request) {
    return receivePicture(request, Boolean(await getContentAdmin()));
}
