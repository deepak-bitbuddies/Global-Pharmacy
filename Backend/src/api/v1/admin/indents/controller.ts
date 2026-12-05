import type { FastifyReply, FastifyRequest } from "fastify"

import { ForbiddenError } from "../../../../shared/errors/index.js"
import { sendSuccess } from "../../../../shared/helpers/http-response.js"
import { paginationMeta } from "../../../../shared/helpers/pagination-meta.js"
import { scopeToUserBranch } from "../../../../shared/helpers/scope-to-user-branch.js"
import { validateSchema } from "../../../../shared/validators/validate-schema.js"
import { createIndentSchema, indentFiltersSchema, indentIdParamSchema, purchaseSheetQuerySchema } from "./schema.js"
import {
  cancelIndent,
  createIndent,
  getIndentDetail,
  getIndentVendorPrices,
  getPurchaseSheet,
  listIndents,
  markIndentOrdered,
} from "./service.js"

/** Indents are raised for the operator's own branch only — the routes using this are branch_user-only. */
function requireOwnBranch(request: FastifyRequest): string {
  if (!request.user.branchId) throw new ForbiddenError("This account isn't linked to a branch")
  return request.user.branchId
}

export async function purchaseSheetHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const query = validateSchema(purchaseSheetQuerySchema, request.query)
  const { rows, ...page } = await getPurchaseSheet({ ...query, branchId: requireOwnBranch(request) })
  sendSuccess(reply, rows, "Success", 200, paginationMeta(page, query.pageSize))
}

export async function createIndentHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const input = validateSchema(createIndentSchema, request.body)
  sendSuccess(reply, await createIndent({ ...input, branchId: requireOwnBranch(request) }, request.user), "Indent submitted", 201)
}

export async function listIndentsHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const filters = scopeToUserBranch(request, validateSchema(indentFiltersSchema, request.query))
  const { rows, ...page } = await listIndents(filters)
  sendSuccess(reply, rows, "Success", 200, paginationMeta(page, filters.pageSize))
}

export async function indentDetailHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const { id } = validateSchema(indentIdParamSchema, request.params)
  sendSuccess(reply, await getIndentDetail(id, request.user))
}

export async function indentVendorPricesHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const { id } = validateSchema(indentIdParamSchema, request.params)
  sendSuccess(reply, await getIndentVendorPrices(id, request.user))
}

export async function markIndentOrderedHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const { id } = validateSchema(indentIdParamSchema, request.params)
  sendSuccess(reply, await markIndentOrdered(id, request.user), "Indent marked as ordered")
}

export async function cancelIndentHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const { id } = validateSchema(indentIdParamSchema, request.params)
  sendSuccess(reply, await cancelIndent(id, request.user), "Indent cancelled")
}
