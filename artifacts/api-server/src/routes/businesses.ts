import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, businessesTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { CreateBusinessBody, UpdateBusinessBody } from "@workspace/api-zod";

const router: IRouter = Router();

// GET /businesses/me
router.get("/businesses/me", requireAuth, async (req, res): Promise<void> => {
  const [business] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.userId, req.user!.userId));

  if (!business) {
    res.status(404).json({ error: "Business profile not found" });
    return;
  }

  res.json(business);
});

// POST /businesses/me
router.post("/businesses/me", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateBusinessBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Check if business already exists
  const [existing] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.userId, req.user!.userId));

  if (existing) {
    res.status(400).json({ error: "Business profile already exists. Use PATCH to update." });
    return;
  }

  const [business] = await db
    .insert(businessesTable)
    .values({ ...parsed.data, userId: req.user!.userId })
    .returning();

  res.status(201).json(business);
});

// PATCH /businesses/me
router.patch("/businesses/me", requireAuth, async (req, res): Promise<void> => {
  const parsed = UpdateBusinessBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [business] = await db
    .update(businessesTable)
    .set(parsed.data)
    .where(eq(businessesTable.userId, req.user!.userId))
    .returning();

  if (!business) {
    res.status(404).json({ error: "Business profile not found" });
    return;
  }

  res.json(business);
});

export default router;
