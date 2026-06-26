import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, leadsTable, assistantsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { CreateLeadBody } from "@workspace/api-zod";

const router: IRouter = Router();

// GET /leads
router.get("/leads", requireAuth, async (req, res): Promise<void> => {
  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.json([]);
    return;
  }

  const leads = await db
    .select()
    .from(leadsTable)
    .where(eq(leadsTable.assistantId, assistant.id));

  res.json(leads);
});

// POST /leads — public endpoint, no auth required (used from public chat widget)
router.post("/leads", async (req, res): Promise<void> => {
  const parsed = CreateLeadBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [lead] = await db
    .insert(leadsTable)
    .values(parsed.data)
    .returning();

  res.status(201).json(lead);
});

export default router;
