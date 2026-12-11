import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import { hashPassword } from "../utils/password.js";
import { recordAuditLog } from "../utils/audit.js";
import { EMAIL_PATTERN } from "../utils/validators.js";
import { assertActiveUserCapacity } from "./plan-limits.js";

const ONBOARDING_ROLES = ["SUPERADMIN"];

const LAB_TEXT_LIMITS = {
  name: 255,
  address: 500,
  phone: 255,
  email: 255,
  tagline: 160,
};
const LAB_FIELDS = Object.keys(LAB_TEXT_LIMITS);

function readLabField(data, field, required = false) {
  const raw = data[field];

  if (raw !== undefined && raw !== null && typeof raw !== "string") {
    throw new ApiError(400, `${field} must be a string.`, {
      field: `laboratory.${field}`,
    });
  }

  const value = typeof raw === "string" ? raw.trim() : "";

  if (!value) {
    if (required) {
      throw new ApiError(400, `${field} is required.`, {
        field: `laboratory.${field}`,
      });
    }
    return null;
  }

  if (value.length > LAB_TEXT_LIMITS[field]) {
    throw new ApiError(
      400,
      `${field} must be ${LAB_TEXT_LIMITS[field]} characters or fewer.`,
      { field: `laboratory.${field}` },
    );
  }

  if (field === "email" && !EMAIL_PATTERN.test(value)) {
    throw new ApiError(400, "Laboratory email must be a valid email address.", {
      field: "laboratory.email",
    });
  }

  return value;
}

function validateRegistration(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new ApiError(400, "Request payload must be a JSON object.");
  }

  const { laboratory, admin } = data;

  if (
    !laboratory ||
    typeof laboratory !== "object" ||
    Array.isArray(laboratory)
  ) {
    throw new ApiError(400, "A laboratory object is required.", {
      field: "laboratory",
    });
  }

  if (!admin || typeof admin !== "object" || Array.isArray(admin)) {
    throw new ApiError(
      400,
      "An admin object with email and password is required.",
      {
        field: "admin",
      },
    );
  }

  const unknownField = Object.keys(laboratory).find(
    (field) => !LAB_FIELDS.includes(field),
  );
  if (unknownField) {
    throw new ApiError(400, `Unsupported laboratory field: ${unknownField}.`, {
      field: `laboratory.${unknownField}`,
    });
  }

  const lab = {
    name: readLabField(laboratory, "name", true),
    address: readLabField(laboratory, "address"),
    phone: readLabField(laboratory, "phone"),
    email: readLabField(laboratory, "email"),
    tagline: readLabField(laboratory, "tagline"),
  };

  const adminEmail =
    typeof admin.email === "string" ? admin.email.trim().toLowerCase() : "";

  if (!adminEmail) {
    throw new ApiError(400, "Admin email is required.", {
      field: "admin.email",
    });
  }

  if (!EMAIL_PATTERN.test(adminEmail)) {
    throw new ApiError(400, "Please provide a valid admin email address.", {
      field: "admin.email",
    });
  }

  const adminPassword = admin.password;

  if (typeof adminPassword !== "string" || adminPassword.length < 8) {
    throw new ApiError(
      400,
      "Admin password must be at least 8 characters long.",
      {
        field: "admin.password",
      },
    );
  }

  if (adminPassword.length > 128) {
    throw new ApiError(400, "Admin password cannot exceed 128 characters.", {
      field: "admin.password",
    });
  }

  return { lab, adminEmail, adminPassword };
}

const laboratorySelect = {
  id: true,
  name: true,
  address: true,
  phone: true,
  email: true,
  tagline: true,
  isActive: true,
  createdAt: true,
};

const adminSelect = {
  id: true,
  email: true,
  role: true,
  isActive: true,
  laboratoryId: true,
  createdAt: true,
};

/**
 * Creates a laboratory and its first LAB_ADMIN in one transaction.
 * Available to SUPERADMIN and SUPPORT_STAFF only; nothing else about
 * existing laboratories or users is exposed or changed here.
 */
export async function registerLaboratoryWithAdmin({ actor, data }) {
  if (!actor || !ONBOARDING_ROLES.includes(actor.role)) {
    throw new ApiError(403, "You are not authorized to register laboratories.");
  }

  const { lab, adminEmail, adminPassword } = validateRegistration(data);

  const existingUser = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new ApiError(409, "A user with this email already exists.", {
      field: "admin.email",
    });
  }

  // Hash before opening the transaction so the slow bcrypt step holds no locks.
  const passwordHash = await hashPassword(adminPassword);

  try {
    return await prisma.$transaction(async (tx) => {
      const laboratory = await tx.laboratory.create({
        data: lab,
        select: laboratorySelect,
      });

      await assertActiveUserCapacity(tx, laboratory.id);

      const admin = await tx.user.create({
        data: {
          email: adminEmail,
          passwordHash,
          role: "LAB_ADMIN",
          laboratoryId: laboratory.id,
        },
        select: adminSelect,
      });

      await recordAuditLog({
        laboratoryId: laboratory.id,
        userId: actor.id,
        action: "LABORATORY_CREATED",
        entity: "Laboratory",
        entityId: laboratory.id,
        details: { name: lab.name, registeredByRole: actor.role },
        db: tx,
      });

      await recordAuditLog({
        laboratoryId: laboratory.id,
        userId: actor.id,
        action: "USER_CREATED",
        entity: "User",
        entityId: admin.id,
        details: { email: adminEmail, role: "LAB_ADMIN" },
        db: tx,
      });

      return { laboratory, admin };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      throw new ApiError(409, "A user with this email already exists.", {
        field: "admin.email",
      });
    }
    throw error;
  }
}

export const labOnboardingService = { registerLaboratoryWithAdmin };

export default labOnboardingService;
