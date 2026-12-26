import { getHost } from "@/lib/host/session";
import { receivePicture } from "@/lib/admin/pictures";

// Stores a photo of an item and returns the URL it can point at.
export async function POST(request: Request) {
    return receivePicture(request, Boolean(await getHost()));
}
