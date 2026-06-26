import { Router, type IRouter } from "express";
import { eq, gte, sql, desc } from "drizzle-orm";
import { db, chatsTable, leadsTable, messagesTable, assistantsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

// GET /dashboard/stats
router.get("/dashboard/stats", requireAuth, async (req, res): Promise<void> => {
  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.json({
      totalChats: 0,
      totalLeads: 0,
      totalMessages: 0,
      assistantStatus: false,
      chatsThisWeek: 0,
      leadsThisWeek: 0,
    });
    return;
  }

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [chatStats] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(chatsTable)
    .where(eq(chatsTable.assistantId, assistant.id));

  const [leadStats] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(leadsTable)
    .where(eq(leadsTable.assistantId, assistant.id));

  const [messageStats] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(messagesTable)
    .where(
      sql`${messagesTable.chatId} IN (SELECT id FROM chats WHERE assistant_id = ${assistant.id})`
    );

  const [chatsThisWeek] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(chatsTable)
    .where(
      sql`${chatsTable.assistantId} = ${assistant.id} AND ${chatsTable.createdAt} >= ${weekAgo}`
    );

  const [leadsThisWeek] = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(leadsTable)
    .where(
      sql`${leadsTable.assistantId} = ${assistant.id} AND ${leadsTable.createdAt} >= ${weekAgo}`
    );

  res.json({
    totalChats: chatStats?.count ?? 0,
    totalLeads: leadStats?.count ?? 0,
    totalMessages: messageStats?.count ?? 0,
    assistantStatus: assistant.isActive,
    chatsThisWeek: chatsThisWeek?.count ?? 0,
    leadsThisWeek: leadsThisWeek?.count ?? 0,
  });
});

// GET /dashboard/recent-chats
router.get("/dashboard/recent-chats", requireAuth, async (req, res): Promise<void> => {
  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.json([]);
    return;
  }

  const chats = await db
    .select({
      id: chatsTable.id,
      assistantId: chatsTable.assistantId,
      sessionId: chatsTable.sessionId,
      visitorName: chatsTable.visitorName,
      visitorEmail: chatsTable.visitorEmail,
      createdAt: chatsTable.createdAt,
      messageCount: sql<number>`(SELECT COUNT(*) FROM messages WHERE messages.chat_id = ${chatsTable.id})::int`,
      lastMessage: sql<string | null>`(SELECT content FROM messages WHERE messages.chat_id = ${chatsTable.id} ORDER BY created_at DESC LIMIT 1)`,
    })
    .from(chatsTable)
    .where(eq(chatsTable.assistantId, assistant.id))
    .orderBy(desc(chatsTable.createdAt))
    .limit(5);

  res.json(chats);
});

export default router;
