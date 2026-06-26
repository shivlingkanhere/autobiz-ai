import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import businessesRouter from "./businesses";
import assistantsRouter from "./assistants";
import faqsRouter from "./faqs";
import chatsRouter from "./chats";
import messagesRouter from "./messages";
import leadsRouter from "./leads";
import dashboardRouter from "./dashboard";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(businessesRouter);
router.use(assistantsRouter);
router.use(faqsRouter);
router.use(chatsRouter);
router.use(messagesRouter);
router.use(leadsRouter);
router.use(dashboardRouter);
router.use(adminRouter);

export default router;
