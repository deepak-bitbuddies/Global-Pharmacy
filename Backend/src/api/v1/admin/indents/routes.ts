import type { FastifyInstance } from "fastify"

import { requireAuth, requireRole } from "../../../../core/auth/guards.js"
import { SystemRoleCode } from "../../../../shared/enums/index.js"
import {
  cancelIndentHandler,
  createIndentHandler,
  indentDetailHandler,
  indentVendorPricesHandler,
  listIndentsHandler,
  markIndentOrderedHandler,
  purchaseSheetHandler,
} from "./controller.js"

// A branch_user (the operator) raises indents for their own branch; the super_admin (the
// supervisor) reviews every branch's indents with vendor prices and marks them ordered once the
// order has been placed outside the system.
export async function indentsRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.addHook("preHandler", requireAuth)
  fastify.addHook("preHandler", requireRole(SystemRoleCode.BRANCH_USER, SystemRoleCode.SUPER_ADMIN))

  const operatorOnly = { preHandler: requireRole(SystemRoleCode.BRANCH_USER) }
  const supervisorOnly = { preHandler: requireRole(SystemRoleCode.SUPER_ADMIN) }

  fastify.get("/purchase-sheet", operatorOnly, purchaseSheetHandler)
  fastify.post("/", operatorOnly, createIndentHandler)
  fastify.get("/", listIndentsHandler)
  fastify.get("/:id", indentDetailHandler)
  fastify.get("/:id/vendor-prices", supervisorOnly, indentVendorPricesHandler)
  fastify.patch("/:id/ordered", supervisorOnly, markIndentOrderedHandler)
  fastify.patch("/:id/cancel", cancelIndentHandler)
}
