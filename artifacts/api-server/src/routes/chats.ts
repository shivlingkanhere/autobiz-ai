import { Router, type IRouter } from "express";
import { eq, and, sql, like, desc } from "drizzle-orm";
import { db, chatsTable, messagesTable, assistantsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import {
  CreateChatBody,
  GetChatParams,
  DeleteChatParams,
  ListChatsQueryParams,
} from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

// GET /chats
router.get("/chats", requireAuth, async (req, res): Promise<void> => {
  const queryParams = ListChatsQueryParams.safeParse(req.query);
  const search = queryParams.success ? queryParams.data.search : undefined;

  // Get user's assistant
  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.json([]);
    return;
  }

  // Get chats with message count and last message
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
    .where(
      and(
        eq(chatsTable.assistantId, assistant.id),
        search
          ? like(chatsTable.visitorName, `%${search}%`)
          : undefined,
      )
    )
    .orderBy(desc(chatsTable.createdAt));

  res.json(chats);
});

// POST /chats
router.post("/chats", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const sessionId = crypto.randomUUID();
  const [chat] = await db
    .insert(chatsTable)
    .values({ ...parsed.data, sessionId })
    .returning();

  res.status(201).json({
    ...chat,
    messageCount: 0,
    lastMessage: null,
  });
});

// GET /chats/:id
router.get("/chats/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetChatParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  const [chat] = await db
    .select()
    .from(chatsTable)
    .where(
      and(
        eq(chatsTable.id, params.data.id),
        eq(chatsTable.assistantId, assistant.id),
      )
    );

  if (!chat) {
    res.status(404).json({ error: "Chat not found" });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.chatId, chat.id))
    .orderBy(messagesTable.createdAt);

  res.json({ ...chat, messages });
});

// DELETE /chats/:id
router.delete("/chats/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteChatParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  const [chat] = await db
    .delete(chatsTable)
    .where(
      and(
        eq(chatsTable.id, params.data.id),
        eq(chatsTable.assistantId, assistant.id),
      )
    )
    .returning();

  if (!chat) {
    res.status(404).json({ error: "Chat not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
