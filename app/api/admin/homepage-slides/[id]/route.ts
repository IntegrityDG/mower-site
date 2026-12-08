import { isReviewAdmin } from "@/lib/reviews/admin-auth";
import { deleteArchivedSlide, saveSlide, setSlideArchived } from "@/lib/homepage-slides/server";
import { isSlideId, validateSlideInput } from "@/lib/homepage-slides/policy";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isReviewAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isSlideId(id)) return Response.json({ error: "Invalid slide." }, { status: 400 });

  let update: Parameters<typeof saveSlide>[0] | "archive" | "restore";
  let version: string;
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid update.");
    version = body.expectedUpdatedAt;
    if (typeof version !== "string" || !Number.isFinite(Date.parse(version))) throw new Error("Reload before saving.");
    if (Object.hasOwn(body, "action")) {
      if (Object.keys(body).some(key => key !== "action" && key !== "expectedUpdatedAt")
        || (body.action !== "archive" && body.action !== "restore")) throw new Error("Invalid slide action.");
      update = body.action;
    } else {
      if (Object.keys(body).some(key => key !== "values" && key !== "expectedUpdatedAt")) throw new Error("Invalid update.");
      update = validateSlideInput(body.values);
    }
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid slide." }, { status: 400 });
  }

  try {
    const slide = typeof update === "string" ? await setSlideArchived(id, version, update) : await saveSlide(update, id, version);
    return Response.json({ slide });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not update slide." }, { status: 409 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isReviewAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isSlideId(id)) return Response.json({ error: "Invalid slide." }, { status: 400 });

  const body = await request.json().catch(() => null);
  const version = body?.expectedUpdatedAt;
  if (!body || Object.keys(body).some(key => key !== "expectedUpdatedAt")
    || typeof version !== "string" || !Number.isFinite(Date.parse(version))) {
    return Response.json({ error: "Reload this archived slide before deleting." }, { status: 400 });
  }

  try {
    await deleteArchivedSlide(id, version);
    return new Response(null, { status: 204 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not delete archived slide." }, { status: 409 });
  }
}
