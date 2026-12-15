import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import { assertUuid, parsePagination } from "../utils/validators.js";
import { stripControlCharacters } from "../utils/sanitizers.js";
import { recordAuditLog } from "../utils/audit.js";

const ANNOUNCEMENT_TYPES = ["INFO", "WARNING", "MAINTENANCE", "PAYMENT"];
const ANNOUNCEMENT_TARGETS = ["ALL", "LABORATORY"];
const ANNOUNCEMENT_FIELDS = [
  "title",
  "message",
  "type",
  "target",
  "laboratoryId",
  "startsAt",
  "expiresAt",
  "isActive",
];
const ADMIN_SELECT = {
  id: true,
  title: true,
  message: true,
  type: true,
  target: true,
  laboratoryId: true,
  laboratory: { select: { id: true, name: true } },
  startsAt: true,
  expiresAt: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

function plainText(value, field, maxLength, minLength = 1) {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be a string.`, { field });
  }
  const cleaned = stripControlCharacters(value)
    .replace(/<[^>]*>/g, "")
    .trim();
  if (cleaned.length < minLength) {
    throw new ApiError(400, `${field} is required.`, { field });
  }
  if (cleaned.length > maxLength) {
    throw new ApiError(400, `${field} cannot exceed ${maxLength} characters.`, {
      field,
    });
  }
  return cleaned;
}

function dateValue(value, field) {
  if (value === undefined || value === null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${field} must be a valid date.`, { field });
  }
  return date;
}

async function validateAnnouncement(data) {
  const unknown = Object.keys(data).find(
    (field) => !ANNOUNCEMENT_FIELDS.includes(field),
  );
  if (unknown) {
    throw new ApiError(400, `Unsupported announcement field: ${unknown}.`, {
      field: unknown,
    });
  }

  const title = plainText(data.title, "title", 150, 3);
  const message = plainText(data.message, "message", 2000);
  const type = typeof data.type === "string" ? data.type.toUpperCase() : "";
  if (!ANNOUNCEMENT_TYPES.includes(type)) {
    throw new ApiError(400, "type must be a valid announcement type.", {
      field: "type",
      validValues: ANNOUNCEMENT_TYPES,
    });
  }
  const target = typeof data.target === "string" ? data.target.toUpperCase() : "";
  if (!ANNOUNCEMENT_TARGETS.includes(target)) {
    throw new ApiError(400, "target must be ALL or LABORATORY.", {
      field: "target",
      validValues: ANNOUNCEMENT_TARGETS,
    });
  }

  let laboratoryId = null;
  if (target === "LABORATORY") {
    if (typeof data.laboratoryId !== "string" || !data.laboratoryId.trim()) {
      throw new ApiError(400, "laboratoryId is required for a targeted announcement.", {
        field: "laboratoryId",
      });
    }
    laboratoryId = data.laboratoryId.trim();
    assertUuid(laboratoryId, "laboratoryId");
    const laboratory = await prisma.laboratory.findUnique({
      where: { id: laboratoryId },
      select: { id: true },
    });
    if (!laboratory) throw new ApiError(404, "Laboratory not found.");
  } else if (data.laboratoryId !== undefined && data.laboratoryId !== null && data.laboratoryId !== "") {
    throw new ApiError(400, "laboratoryId must be empty when target is ALL.", {
      field: "laboratoryId",
    });
  }

  const startsAt = dateValue(data.startsAt, "startsAt");
  const expiresAt = dateValue(data.expiresAt, "expiresAt");
  if (startsAt && expiresAt && expiresAt <= startsAt) {
    throw new ApiError(400, "expiresAt must be later than startsAt.", {
      field: "expiresAt",
    });
  }
  if (typeof data.isActive !== "boolean") {
    throw new ApiError(400, "isActive must be a boolean.", { field: "isActive" });
  }

  return {
    title,
    message,
    type,
    target,
    laboratoryId,
    startsAt,
    expiresAt,
    isActive: data.isActive,
  };
}

export async function listAdminAnnouncements({ query }) {
  const { page, limit, skip } = parsePagination(query);
  const [announcements, total] = await prisma.$transaction([
    prisma.announcement.findMany({
      select: ADMIN_SELECT,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.announcement.count(),
  ]);
  return {
    announcements,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getAdminAnnouncement({ announcementId }) {
  assertUuid(announcementId, "id");
  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    select: ADMIN_SELECT,
  });
  if (!announcement) throw new ApiError(404, "Announcement not found.");
  return announcement;
}

export async function createAnnouncement({ actor, data }) {
  const cleanData = await validateAnnouncement(data);
  return prisma.$transaction(async (tx) => {
    const announcement = await tx.announcement.create({
      data: cleanData,
      select: ADMIN_SELECT,
    });
    await recordAuditLog({
      laboratoryId: announcement.laboratoryId,
      userId: actor.id,
      action: "ANNOUNCEMENT_CREATED",
      entity: "Announcement",
      entityId: announcement.id,
      details: {
        title: announcement.title,
        type: announcement.type,
        target: announcement.target,
        laboratoryId: announcement.laboratoryId,
      },
      db: tx,
    });
    return announcement;
  });
}

export async function updateAnnouncement({ actor, announcementId, data }) {
  assertUuid(announcementId, "id");
  const existing = await prisma.announcement.findUnique({
    where: { id: announcementId },
    select: ADMIN_SELECT,
  });
  if (!existing) throw new ApiError(404, "Announcement not found.");
  const unknown = Object.keys(data || {}).find(
    (field) => !ANNOUNCEMENT_FIELDS.includes(field),
  );
  if (unknown) {
    throw new ApiError(400, `Unsupported announcement field: ${unknown}.`, {
      field: unknown,
    });
  }
  if (!data || Object.keys(data).length === 0) {
    throw new ApiError(400, "At least one announcement field must be provided.");
  }

  const target =
    data.target === undefined
      ? existing.target
      : typeof data.target === "string"
        ? data.target.toUpperCase()
        : data.target;
  const cleanData = await validateAnnouncement({
    title: data.title === undefined ? existing.title : data.title,
    message: data.message === undefined ? existing.message : data.message,
    type: data.type === undefined ? existing.type : data.type,
    target,
    laboratoryId: target === "ALL"
      ? null
      : data.laboratoryId === undefined
        ? existing.laboratoryId
        : data.laboratoryId,
    startsAt: data.startsAt === undefined ? existing.startsAt : data.startsAt,
    expiresAt: data.expiresAt === undefined ? existing.expiresAt : data.expiresAt,
    isActive: data.isActive === undefined ? existing.isActive : data.isActive,
  });

  return prisma.$transaction(async (tx) => {
    const announcement = await tx.announcement.update({
      where: { id: announcementId },
      data: cleanData,
      select: ADMIN_SELECT,
    });
    await recordAuditLog({
      laboratoryId: announcement.laboratoryId,
      userId: actor.id,
      action: "ANNOUNCEMENT_UPDATED",
      entity: "Announcement",
      entityId: announcement.id,
      details: {
        title: announcement.title,
        type: announcement.type,
        target: announcement.target,
        laboratoryId: announcement.laboratoryId,
        isActive: announcement.isActive,
      },
      db: tx,
    });
    return announcement;
  });
}

export async function deleteAnnouncement({ actor, announcementId }) {
  assertUuid(announcementId, "id");
  return prisma.$transaction(async (tx) => {
    const announcement = await tx.announcement.findUnique({
      where: { id: announcementId },
      select: { id: true, title: true, target: true, laboratoryId: true },
    });
    if (!announcement) throw new ApiError(404, "Announcement not found.");

    await tx.announcement.delete({ where: { id: announcementId } });
    await recordAuditLog({
      laboratoryId: announcement.laboratoryId,
      userId: actor.id,
      action: "ANNOUNCEMENT_DELETED",
      entity: "Announcement",
      entityId: announcement.id,
      details: {
        title: announcement.title,
        target: announcement.target,
        laboratoryId: announcement.laboratoryId,
      },
      db: tx,
    });
    return { id: announcement.id };
  });
}

function assertLaboratoryUser(actor) {
  if (!["LAB_ADMIN", "LAB_TECH"].includes(actor?.role) || !actor.laboratoryId) {
    throw new ApiError(403, "You must belong to a laboratory to view announcements.");
  }
}

function targetedToLaboratory(laboratoryId) {
  return {
    OR: [
      { target: "ALL" },
      { target: "LABORATORY", laboratoryId },
    ],
  };
}

export async function listActiveAnnouncements({ actor, now = new Date() }) {
  assertLaboratoryUser(actor);
  return prisma.announcement.findMany({
    where: {
      isActive: true,
      AND: [
        targetedToLaboratory(actor.laboratoryId),
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        { dismissals: { none: { userId: actor.id } } },
      ],
    },
    select: ADMIN_SELECT,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export async function listPastAnnouncements({ actor, query, now = new Date() }) {
  assertLaboratoryUser(actor);
  const { page, limit, skip } = parsePagination(query);
  const where = {
    AND: [
      targetedToLaboratory(actor.laboratoryId),
      // Only notices that were actually live and have run their course.
      // Inactive rows may be drafts or withdrawn before they started, so
      // they never reach labs.
      { isActive: true },
      { expiresAt: { lte: now } },
    ],
  };
  const [announcements, total] = await prisma.$transaction([
    prisma.announcement.findMany({
      where,
      select: ADMIN_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: limit,
    }),
    prisma.announcement.count({ where }),
  ]);
  return {
    announcements,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function dismissAnnouncement({ actor, announcementId, now = new Date() }) {
  assertLaboratoryUser(actor);
  assertUuid(announcementId, "id");
  const announcement = await prisma.announcement.findFirst({
    where: {
      id: announcementId,
      isActive: true,
      AND: [
        targetedToLaboratory(actor.laboratoryId),
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      ],
    },
    select: { id: true },
  });
  if (!announcement) throw new ApiError(404, "Announcement not found.");

  await prisma.announcementDismissal.upsert({
    where: {
      announcementId_userId: {
        announcementId,
        userId: actor.id,
      },
    },
    create: { announcementId, userId: actor.id },
    update: {},
  });
  return { announcementId, dismissed: true };
}
