import { createBulkDemoAreaAssignmentHandler, createDemoAreaAssignmentHandlers } from "@/lib/demo-scheduling/area-planning-handlers";
import { saveBulkDemoAreaAssignments, saveDemoAreaAssignment } from "@/lib/demo-scheduling/server";
import { isReviewAdmin } from "@/lib/reviews/admin-auth";

const handlers = createDemoAreaAssignmentHandlers({ isAdmin: isReviewAdmin, save: saveDemoAreaAssignment });
export const PUT = handlers.PUT;
export const PATCH = createBulkDemoAreaAssignmentHandler({ isAdmin: isReviewAdmin, save: saveBulkDemoAreaAssignments });
