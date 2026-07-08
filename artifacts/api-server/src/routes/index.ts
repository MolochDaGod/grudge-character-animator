import { Router, type IRouter } from "express";
import healthRouter from "./health";
import adminRouter from "./admin";
import animationsRouter from "./animations";
import toolsRouter from "./tools";
import harvestRouter from "./harvest";
import characterRouter from "./character";
import worldOverridesRouter from "./worldOverrides";
import skillsRouter from "./skills";
import gbuxRouter from "./gbux";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminRouter);
router.use(animationsRouter);
router.use(toolsRouter);
router.use(harvestRouter);
router.use(characterRouter);
router.use(worldOverridesRouter);
router.use(skillsRouter);
router.use(gbuxRouter);

export default router;
