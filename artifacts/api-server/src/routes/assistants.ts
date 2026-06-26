import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, assistantsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import {
  CreateAssistantBody,
  UpdateAssistantBody,
  ToggleAssistantStatusBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

// GET /assistants/me
router.get("/assistants/me", requireAuth, async (req, res): Promise<void> => {
  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  res.json(assistant);
});

// POST /assistants/me
router.post("/assistants/me", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateAssistantBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (existing) {
    res.status(400).json({ error: "Assistant already exists. Use PATCH to update." });
    return;
  }

  const [assistant] = await db
    .insert(assistantsTable)
    .values({ ...parsed.data, userId: req.user!.userId })
    .returning();

  res.status(201).json(assistant);
});

// PATCH /assistants/me
router.patch("/assistants/me", requireAuth, async (req, res): Promise<void> => {
  const parsed = UpdateAssistantBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [assistant] = await db
    .update(assistantsTable)
    .set(parsed.data)
    .where(eq(assistantsTable.userId, req.user!.userId))
    .returning();

  if (!assistant) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  res.json(assistant);
});

// PATCH /assistants/me/status
router.patch("/assistants/me/status", requireAuth, async (req, res): Promise<void> => {
  const parsed = ToggleAssistantStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [assistant] = await db
    .update(assistantsTable)
    .set({ isActive: parsed.data.isActive })
    .where(eq(assistantsTable.userId, req.user!.userId))
    .returning();

  if (!assistant) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  res.json(assistant);
});

export default router;
