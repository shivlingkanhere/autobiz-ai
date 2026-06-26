import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, faqsTable, assistantsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { CreateFaqBody, UpdateFaqBody, UpdateFaqParams, DeleteFaqParams } from "@workspace/api-zod";

const router: IRouter = Router();

// Helper: get assistant for current user
async function getAssistantId(userId: number): Promise<number | null> {
  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, userId));
  return assistant?.id ?? null;
}

// GET /faqs
router.get("/faqs", requireAuth, async (req, res): Promise<void> => {
  const assistantId = await getAssistantId(req.user!.userId);
  if (!assistantId) {
    res.json([]);
    return;
  }

  const faqs = await db
    .select()
    .from(faqsTable)
    .where(eq(faqsTable.assistantId, assistantId));

  res.json(faqs);
});

// POST /faqs
router.post("/faqs", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateFaqBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const assistantId = await getAssistantId(req.user!.userId);
  if (!assistantId) {
    res.status(404).json({ error: "Create an assistant first before adding FAQs" });
    return;
  }

  const [faq] = await db
    .insert(faqsTable)
    .values({ ...parsed.data, assistantId })
    .returning();

  res.status(201).json(faq);
});

// PATCH /faqs/:id
router.patch("/faqs/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateFaqParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateFaqBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const assistantId = await getAssistantId(req.user!.userId);
  if (!assistantId) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  const [faq] = await db
    .update(faqsTable)
    .set(body.data)
    .where(and(eq(faqsTable.id, params.data.id), eq(faqsTable.assistantId, assistantId)))
    .returning();

  if (!faq) {
    res.status(404).json({ error: "FAQ not found" });
    return;
  }

  res.json(faq);
});

// DELETE /faqs/:id
router.delete("/faqs/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteFaqParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const assistantId = await getAssistantId(req.user!.userId);
  if (!assistantId) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  const [faq] = await db
    .delete(faqsTable)
    .where(and(eq(faqsTable.id, params.data.id), eq(faqsTable.assistantId, assistantId)))
    .returning();

  if (!faq) {
    res.status(404).json({ error: "FAQ not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
