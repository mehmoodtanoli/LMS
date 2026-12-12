import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import { recordAuditLog } from "../utils/audit.js";
import { stripControlCharacters } from "../utils/sanitizers.js";
import {
  assertUuid,
  normalizeString,
  parsePagination,
} from "../utils/validators.js";

const DESK_ROLES = ["SUPERADMIN", "SUPPORT_STAFF"];
const LAB_ROLES = ["LAB_ADMIN", "LAB_TECH"];
const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const TICKET_CATEGORIES = [
  "TECHNICAL_ISSUE",
  "COMPLAINT",
  "FEATURE_REQUEST",
  "GENERAL_INQUIRY",
  "OTHER",
];
const SUPPORT_TEAM_LABEL = "Natija Support Team";
const MIN_REPLY_LENGTH = 1;
const MAX_REPLY_LENGTH = 2000;
const MAX_SEARCH_LENGTH = 100;
const STAFF_ROLES = ["SUPERADMIN", "SUPPORT_STAFF"];

function getUserDisplayName(user) {
  return user.email;
}

const deskListSelect = {
  id: true,
  referenceCode: true,
  category: true,
  status: true,
  subject: true,
  createdAt: true,
  updatedAt: true,
  laboratory: { select: { id: true, name: true } },
  user: { select: { id: true, email: true, role: true } },
  _count: { select: { replies: true } },
};

const deskDetailSelect = {
  ...deskListSelect,
  description: true,
  contactInfo: true,
  replies: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      message: true,
      createdAt: true,
      user: { select: { id: true, email: true, role: true } },
    },
  },
};

const labListSelect = {
  id: true,
  referenceCode: true,
  category: true,
  status: true,
  subject: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { email: true } },
  _count: { select: { replies: true } },
};

const labDetailSelect = {
  ...labListSelect,
  description: true,
  contactInfo: true,
  replies: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      message: true,
      createdAt: true,
      user: { select: { email: true, role: true } },
    },
  },
};

function assertDeskAccess(actor) {
  if (!actor || !DESK_ROLES.includes(actor.role)) {
    throw new ApiError(
      403,
      "You are not authorized to access the support desk.",
    );
  }
}

function assertLabAccess(actor) {
  if (!actor || !LAB_ROLES.includes(actor.role) || !actor.laboratoryId) {
    throw new ApiError(
      403,
      "You must belong to a laboratory to view its support tickets.",
    );
  }
}

function parseEnumFilter(value, allowed, fieldName) {
  const normalized = normalizeString(value).toUpperCase();
  if (!normalized) return undefined;

  if (!allowed.includes(normalized)) {
    throw new ApiError(
      400,
      `${fieldName} must be one of ${allowed.join(", ")}.`,
      {
        field: fieldName,
        validValues: allowed,
      },
    );
  }

  return normalized;
}

function buildMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

function toDeskTicket(ticket) {
  const { user, _count, replies, ...rest } = ticket;
  const result = { ...rest, submittedBy: user, replyCount: _count.replies };

  if (replies) {
    result.replies = replies.map((reply) => ({
      id: reply.id,
      message: reply.message,
      createdAt: reply.createdAt,
      author: {
        displayName: getUserDisplayName(reply.user),
        email: reply.user.email,
        role: reply.user.role,
      },
      isStaff: STAFF_ROLES.includes(reply.user.role),
    }));
  }

  result.submitter = {
    displayName: getUserDisplayName(user),
    email: user.email,
    role: user.role,
  };

  return result;
}

function toLabTicket(ticket) {
  const { user, _count, replies, ...rest } = ticket;
  const result = {
    ...rest,
    submittedBy: user?.email ?? null,
    replyCount: _count.replies,
  };

  if (replies) {
    result.replies = replies.map((reply) => ({
      id: reply.id,
      message: reply.message,
      createdAt: reply.createdAt,
      author: STAFF_ROLES.includes(reply.user.role)
        ? { displayName: SUPPORT_TEAM_LABEL }
        : { displayName: getUserDisplayName(reply.user) },
      isStaff: STAFF_ROLES.includes(reply.user.role),
    }));
  }

  return result;
}

function buildDeskWhere(query) {
  const where = {};

  const rawStatus = normalizeString(query?.status);
  if (rawStatus) {
    const statuses = rawStatus
      .split(",")
      .map((status) => status.trim().toUpperCase());
    if (statuses.some((status) => !TICKET_STATUSES.includes(status))) {
      throw new ApiError(
        400,
        `status must contain only ${TICKET_STATUSES.join(", ")}.`,
        { field: "status", validValues: TICKET_STATUSES },
      );
    }
    where.status =
      statuses.length === 1 ? statuses[0] : { in: [...new Set(statuses)] };
  }

  const category = parseEnumFilter(
    query?.category,
    TICKET_CATEGORIES,
    "category",
  );
  if (category) where.category = category;

  const laboratoryId = normalizeString(query?.laboratoryId);
  if (laboratoryId) {
    assertUuid(laboratoryId, "laboratoryId");
    where.laboratoryId = laboratoryId;
  }

  const q = normalizeString(query?.q).slice(0, MAX_SEARCH_LENGTH);
  const search = normalizeString(query?.search).slice(0, MAX_SEARCH_LENGTH);
  if (q) {
    where.OR = [
      { referenceCode: { contains: q, mode: "insensitive" } },
      { subject: { contains: q, mode: "insensitive" } },
    ];
  } else if (search) {
    where.OR = [
      { referenceCode: { contains: search, mode: "insensitive" } },
      { subject: { contains: search, mode: "insensitive" } },
      { user: { email: { contains: search, mode: "insensitive" } } },
      { laboratory: { name: { contains: search, mode: "insensitive" } } },
    ];
  }

  return where;
}

function buildLabWhere(actor, query) {
  const where = { laboratoryId: actor.laboratoryId };

  const status = parseEnumFilter(query?.status, TICKET_STATUSES, "status");
  if (status) where.status = status;

  return where;
}

function cleanReplyMessage(message) {
  const cleaned = stripControlCharacters(
    typeof message === "string" ? message : "",
  ).trim();

  if (cleaned.length < MIN_REPLY_LENGTH) {
    throw new ApiError(
      400,
      `Reply must be at least ${MIN_REPLY_LENGTH} characters long.`,
      { field: "message" },
    );
  }

  if (cleaned.length > MAX_REPLY_LENGTH) {
    throw new ApiError(
      400,
      `Reply cannot exceed ${MAX_REPLY_LENGTH} characters.`,
      {
        field: "message",
      },
    );
  }

  return cleaned;
}

/* ----------------------------- Support desk ----------------------------- */

export async function listDeskTickets({ actor, query }) {
  assertDeskAccess(actor);

  const { page, limit, skip } = parsePagination(query, 1, 20, 50);
  const where = buildDeskWhere(query);

  const [tickets, total] = await prisma.$transaction([
    prisma.supportTicket.findMany({
      where,
      select: deskListSelect,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.supportTicket.count({ where }),
  ]);

  return {
    tickets: tickets.map(toDeskTicket),
    meta: buildMeta({ page, limit, total }),
  };
}

export async function getDeskTicket({ actor, ticketId }) {
  assertDeskAccess(actor);
  assertUuid(ticketId, "id");

  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    select: deskDetailSelect,
  });

  if (!ticket) {
    throw new ApiError(404, "Support ticket not found.");
  }

  return toDeskTicket(ticket);
}

async function createTicketReply({ actor, ticketId, message, audience }) {
  if (audience === "desk") {
    assertDeskAccess(actor);
  } else {
    assertLabAccess(actor);
  }
  assertUuid(ticketId, "id");
  const cleanedMessage = cleanReplyMessage(message);

  return prisma.$transaction(async (tx) => {
    const ticket = await tx.supportTicket.findFirst({
      where: audience === "lab"
        ? { id: ticketId, laboratoryId: actor.laboratoryId }
        : { id: ticketId },
      select: {
        id: true,
        referenceCode: true,
        status: true,
        laboratoryId: true,
      },
    });

    if (!ticket) {
      throw new ApiError(404, "Support ticket not found.");
    }

    const reply = await tx.supportTicketReply.create({
      data: { ticketId: ticket.id, userId: actor.id, message: cleanedMessage },
      select: {
        id: true,
        message: true,
        createdAt: true,
        user: { select: { email: true, role: true } },
      },
    });

    const nextStatus =
      audience === "desk"
        ? ticket.status === "OPEN"
          ? "IN_PROGRESS"
          : ticket.status
        : ["RESOLVED", "CLOSED"].includes(ticket.status)
          ? "OPEN"
          : ticket.status;
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: { status: nextStatus },
    });

    await recordAuditLog({
      laboratoryId: ticket.laboratoryId,
      userId: actor.id,
      action: "SUPPORT_TICKET_REPLIED",
      entity: "SupportTicket",
      entityId: ticket.referenceCode,
      details: {
        replyId: reply.id,
        statusBefore: ticket.status,
        statusAfter: nextStatus,
      },
      db: tx,
    });

    if (nextStatus !== ticket.status) {
      await recordAuditLog({
        laboratoryId: ticket.laboratoryId,
        userId: actor.id,
        action: "SUPPORT_TICKET_STATUS_CHANGED",
        entity: "SupportTicket",
        entityId: ticket.referenceCode,
        details: { from: ticket.status, to: nextStatus },
        db: tx,
      });
    }

    const isStaff = STAFF_ROLES.includes(reply.user.role);
    return {
      reply: {
        id: reply.id,
        message: reply.message,
        createdAt: reply.createdAt,
        author:
          audience === "lab"
            ? isStaff
              ? { displayName: SUPPORT_TEAM_LABEL }
              : { displayName: getUserDisplayName(reply.user) }
            : {
                displayName: getUserDisplayName(reply.user),
                email: reply.user.email,
                role: reply.user.role,
              },
        isStaff,
      },
      ticketStatus: nextStatus,
    };
  });
}

export async function replyToTicket({ actor, ticketId, message }) {
  return createTicketReply({ actor, ticketId, message, audience: "desk" });
}

export async function replyToLabTicket({ actor, ticketId, message }) {
  return createTicketReply({ actor, ticketId, message, audience: "lab" });
}

export async function setTicketStatus({ actor, ticketId, status }) {
  assertDeskAccess(actor);
  assertUuid(ticketId, "id");

  const nextStatus = parseEnumFilter(status, TICKET_STATUSES, "status");
  if (!nextStatus) {
    throw new ApiError(400, "status is required.", {
      field: "status",
      validValues: TICKET_STATUSES,
    });
  }

  return prisma.$transaction(async (tx) => {
    const ticket = await tx.supportTicket.findUnique({
      where: { id: ticketId },
      select: {
        id: true,
        referenceCode: true,
        status: true,
        laboratoryId: true,
      },
    });

    if (!ticket) {
      throw new ApiError(404, "Support ticket not found.");
    }

    if (ticket.status === nextStatus) {
      throw new ApiError(409, `Ticket is already ${nextStatus}.`);
    }

    const updated = await tx.supportTicket.update({
      where: { id: ticket.id },
      data: { status: nextStatus },
      select: deskListSelect,
    });

    await recordAuditLog({
      laboratoryId: ticket.laboratoryId,
      userId: actor.id,
      action: "SUPPORT_TICKET_STATUS_CHANGED",
      entity: "SupportTicket",
      entityId: ticket.referenceCode,
      details: { from: ticket.status, to: nextStatus },
      db: tx,
    });

    return toDeskTicket(updated);
  });
}

/* ------------------------------- Lab view ------------------------------- */

export async function listLabTickets({ actor, query }) {
  assertLabAccess(actor);

  const { page, limit, skip } = parsePagination(query);
  const where = buildLabWhere(actor, query);

  const [tickets, total] = await prisma.$transaction([
    prisma.supportTicket.findMany({
      where,
      select: labListSelect,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.supportTicket.count({ where }),
  ]);

  return {
    tickets: tickets.map(toLabTicket),
    meta: buildMeta({ page, limit, total }),
  };
}

export async function getLabTicket({ actor, ticketId }) {
  assertLabAccess(actor);
  assertUuid(ticketId, "id");

  // Scoped by laboratoryId; a ticket from another lab looks the same as a missing one.
  const ticket = await prisma.supportTicket.findFirst({
    where: { id: ticketId, laboratoryId: actor.laboratoryId },
    select: labDetailSelect,
  });

  if (!ticket) {
    throw new ApiError(404, "Support ticket not found.");
  }

  return toLabTicket(ticket);
}

export const supportDeskService = {
  listDeskTickets,
  getDeskTicket,
  replyToTicket,
  replyToLabTicket,
  setTicketStatus,
  listLabTickets,
  getLabTicket,
};

export default supportDeskService;
