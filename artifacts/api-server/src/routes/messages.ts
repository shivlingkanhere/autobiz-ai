import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, chatsTable, messagesTable, assistantsTable, faqsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { SendMessageBody, SendMessageParams } from "@workspace/api-zod";

const router: IRouter = Router();

/**
 * Simple rule-based AI response generator.
 * Uses the assistant's business info and FAQs to generate contextual replies.
 * In production, this would be replaced with a real LLM API call.
 */
async function generateAIResponse(
  userMessage: string,
  assistantId: number,
  businessInfo: string | null,
): Promise<string> {
  const lowerMsg = userMessage.toLowerCase();

  // Load FAQs for the assistant
  const faqs = await db
    .select()
    .from(faqsTable)
    .where(eq(faqsTable.assistantId, assistantId));

  // Check if user message matches any FAQ
  for (const faq of faqs) {
    const keywords = faq.question.toLowerCase().split(/\s+/);
    const matchCount = keywords.filter((k) => k.length > 3 && lowerMsg.includes(k)).length;
    if (matchCount >= 2 || lowerMsg.includes(faq.question.toLowerCase())) {
      return faq.answer;
    }
  }

  // Default contextual responses based on common intents
  if (lowerMsg.includes("hello") || lowerMsg.includes("hi") || lowerMsg.includes("hey")) {
    return "Hello! Welcome! How can I assist you today?";
  }
  if (lowerMsg.includes("price") || lowerMsg.includes("cost") || lowerMsg.includes("pricing")) {
    return "Thank you for your interest in our pricing! Please contact our sales team or check our website for the latest pricing information.";
  }
  if (lowerMsg.includes("contact") || lowerMsg.includes("email") || lowerMsg.includes("phone")) {
    return "You can reach us through our website's contact form, or leave your details and we'll get back to you shortly!";
  }
  if (lowerMsg.includes("hour") || lowerMsg.includes("open") || lowerMsg.includes("available")) {
    return "Our support team is available during business hours. For urgent matters, please check our website for emergency contact options.";
  }
  if (lowerMsg.includes("return") || lowerMsg.includes("refund")) {
    return "We have a straightforward returns policy. Please contact our support team with your order details and we'll help you right away.";
  }
  if (lowerMsg.includes("thank")) {
    return "You're welcome! Is there anything else I can help you with?";
  }
  if (lowerMsg.includes("bye") || lowerMsg.includes("goodbye")) {
    return "Goodbye! Feel free to come back anytime if you have more questions. Have a great day!";
  }

  // Use business info context if available
  if (businessInfo) {
    return `Thank you for your question! Based on our information: ${businessInfo.substring(0, 200)}... For more specific details, please don't hesitate to reach out to our team directly.`;
  }

  return "Thank you for your message! Our team will be happy to help you. Could you please provide more details about your question so we can assist you better?";
}

// POST /chats/:chatId/messages
router.post("/chats/:chatId/messages", requireAuth, async (req, res): Promise<void> => {
  const params = SendMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SendMessageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  // Get user's assistant
  const [assistant] = await db
    .select()
    .from(assistantsTable)
    .where(eq(assistantsTable.userId, req.user!.userId));

  if (!assistant) {
    res.status(404).json({ error: "Assistant not found" });
    return;
  }

  // Verify the chat belongs to this assistant
  const [chat] = await db
    .select()
    .from(chatsTable)
    .where(
      and(
        eq(chatsTable.id, params.data.chatId),
        eq(chatsTable.assistantId, assistant.id),
      )
    );

  if (!chat) {
    res.status(404).json({ error: "Chat not found" });
    return;
  }

  // Save user message
  const [userMessage] = await db
    .insert(messagesTable)
    .values({
      chatId: chat.id,
      role: "user",
      content: body.data.content,
    })
    .returning();

  // Generate AI response
  const aiText = await generateAIResponse(
    body.data.content,
    assistant.id,
    assistant.businessInfo,
  );

  // Save assistant message
  const [assistantMessage] = await db
    .insert(messagesTable)
    .values({
      chatId: chat.id,
      role: "assistant",
      content: aiText,
    })
    .returning();

  res.status(201).json({
    userMessage,
    assistantMessage,
  });
});

export default router;
