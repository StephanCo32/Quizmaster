import { NextResponse } from "next/server";
import { z } from "zod";
import { pictureUrlSchema } from "@/lib/admin/picture-url";
import { removeUnusedPictures } from "@/lib/admin/pictures";
import { getContentAdmin } from "@/lib/host/session";
import {
    deletePictureCaptionTemplate,
    getPictureCaptionTemplateSource,
    updatePictureCaptionTemplate,
} from "@/lib/admin/templates";

const updateSchema = z.object({
    commandId: z.string().uuid(),
    expectedRevision: z.number().int().nonnegative(),
    name: z.string().trim().min(1).max(100),
    pictureUrl: pictureUrlSchema,
    officialCaption: z.string().trim().min(1).max(280),
});
const deleteSchema = z.object({ commandId: z.string().uuid(), expectedRevision: z.number().int().nonnegative() });

export async function PUT(request: Request, context: { params: Promise<{ templateId: string }> }) {
    const admin = await getContentAdmin();
    if (!admin) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { templateId } = await context.params;
    try {
        const previous = (await getPictureCaptionTemplateSource(templateId))?.picture_url;
        const template = await updatePictureCaptionTemplate({ adminId: admin.id, templateId, ...parsed.data });
        await removeUnusedPictures(previous);
        return NextResponse.json({ template });
    } catch (error) {
        const message = error instanceof Error ? error.message : "unavailable";
        return NextResponse.json(
            {
                error:
                    message === "official_caption_required"
                        ? message
                        : message === "stale_revision"
                          ? message
                          : "unavailable",
            },
            { status: message === "official_caption_required" ? 400 : message === "stale_revision" ? 409 : 503 },
        );
    }
}

export async function DELETE(request: Request, context: { params: Promise<{ templateId: string }> }) {
    const admin = await getContentAdmin();
    if (!admin) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const parsed = deleteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { templateId } = await context.params;
    try {
        const previous = (await getPictureCaptionTemplateSource(templateId))?.picture_url;
        const deleted = await deletePictureCaptionTemplate({ adminId: admin.id, templateId, ...parsed.data });
        await removeUnusedPictures(previous);
        return NextResponse.json({ deleted });
    } catch (error) {
        return NextResponse.json(
            { error: error instanceof Error && error.message === "stale_revision" ? "stale_revision" : "unavailable" },
            { status: error instanceof Error && error.message === "stale_revision" ? 409 : 503 },
        );
    }
}
