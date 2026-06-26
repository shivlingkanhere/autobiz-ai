import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, usersTable, businessesTable, assistantsTable, chatsTable, messagesTable, leadsTable } from "@workspace/db";
import { requireAdmin } from "../middlewares/auth";
import { AdminLoginBody, AdminBlockUserBody, AdminBlockUserParams } from "@workspace/api-zod";
import bcrypt from "bcryptjs";
import { signToken } from "../middlewares/auth";

const router: IRouter = Router();

// POST /admin/login
router.post("/admin/login", async (req, res): Promise<void> => {
  const parsed = AdminLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email));

  if (!user || user.role !== "admin") {
    res.status(401).json({ error: "Invalid admin credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid admin credentials" });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role });

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isBlocked: user.isBlocked,
      createdAt: user.createdAt,
    },
  });
});

// GET /admin/users
router.get("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  const users = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      role: usersTable.role,
      isBlocked: usersTable.isBlocked,
      createdAt: usersTable.createdAt,
      chatCount: sql<number | null>`(
        SELECT COUNT(*) FROM chats
        JOIN assistants ON chats.assistant_id = assistants.id
        WHERE assistants.user_id = ${usersTable.id}
      )::int`,
      leadCount: sql<number | null>`(
        SELECT COUNT(*) FROM leads
        JOIN assistants ON leads.assistant_id = assistants.id
        WHERE assistants.user_id = ${usersTable.id}
      )::int`,
    })
    .from(usersTable)
    .orderBy(usersTable.createdAt);

  res.json(users);
});

// PATCH /admin/users/:id/block
router.patch("/admin/users/:id/block", requireAdmin, async (req, res): Promise<void> => {
  const params = AdminBlockUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AdminBlockUserBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  // Prevent admin from blocking themselves
  if (params.data.id === req.user!.userId) {
    res.status(400).json({ error: "Cannot block your own account" });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set({ isBlocked: body.data.isBlocked })
    .where(eq(usersTable.id, params.data.id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isBlocked: user.isBlocked,
    createdAt: user.createdAt,
    chatCount: null,
    leadCount: null,
  });
});

// GET /admin/stats
router.get("/admin/stats", requireAdmin, async (req, res): Promise<void> => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [[totalUsers], [totalBusinesses], [totalAssistants], [totalChats], [totalMessages], [totalLeads], [newUsersThisWeek]] =
    await Promise.all([
      db.select({ count: sql<number>`COUNT(*)::int` }).from(usersTable),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(businessesTable),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(assistantsTable),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(chatsTable),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(messagesTable),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(leadsTable),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(usersTable).where(sql`${usersTable.createdAt} >= ${weekAgo}`),
    ]);

  res.json({
    totalUsers: totalUsers?.count ?? 0,
    totalBusinesses: totalBusinesses?.count ?? 0,
    totalAssistants: totalAssistants?.count ?? 0,
    totalChats: totalChats?.count ?? 0,
    totalMessages: totalMessages?.count ?? 0,
    totalLeads: totalLeads?.count ?? 0,
    newUsersThisWeek: newUsersThisWeek?.count ?? 0,
  });
});

// GET /admin/businesses
router.get("/admin/businesses", requireAdmin, async (req, res): Promise<void> => {
  const businesses = await db.select().from(businessesTable);
  res.json(businesses);
});

// GET /admin/assistants
router.get("/admin/assistants", requireAdmin, async (req, res): Promise<void> => {
  const assistants = await db.select().from(assistantsTable);
  res.json(assistants);
});

export default router;
