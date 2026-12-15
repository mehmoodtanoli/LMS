import test from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/prisma.js";
import {
  listDeskTickets,
  getDeskTicket,
  replyToTicket,
  replyToLabTicket,
  setTicketStatus,
  listLabTickets,
  getLabTicket,
} from "../src/services/support-desk.service.js";
import { registerLaboratoryWithAdmin } from "../src/services/lab-onboarding.service.js";
import { createUser } from "../src/services/user.service.js";

const TICKET_ID = "11111111-1111-4111-8111-111111111111";
const LAB_ID = "22222222-2222-4222-8222-222222222222";
const STAFF = {
  id: "33333333-3333-4333-8333-333333333333",
  email: "staff@lms.test",
  role: "SUPPORT_STAFF",
  laboratoryId: null,
};
const SUPERADMIN = {
  id: "44444444-4444-4444-8444-444444444444",
  email: "root@lms.test",
  role: "SUPERADMIN",
  laboratoryId: null,
};
const LAB_ADMIN = {
  id: "55555555-5555-4555-8555-555555555555",
  email: "admin@apex.test",
  role: "LAB_ADMIN",
  laboratoryId: LAB_ID,
};

function patch(target, key, value) {
  const original = target[key];
  target[key] = value;
  return () => {
    target[key] = original;
  };
}

function statusOf(error) {
  return error?.statusCode;
}

function makeReplyTx({ status = "OPEN", audits, updates }) {
  return {
    supportTicket: {
      findFirst: async () => ({
        id: TICKET_ID,
        referenceCode: "SUP-20261129-ABCD",
        status,
        laboratoryId: LAB_ID,
      }),
      update: async (args) => {
        updates.push(args);
        return {};
      },
    },
    supportTicketReply: {
      create: async ({ data }) => ({
        id: "r1",
        message: data.message,
        createdAt: new Date(),
        user: { email: STAFF.email, role: STAFF.role },
      }),
    },
    auditLog: {
      create: async ({ data }) => {
        audits.push(data);
        return data;
      },
    },
  };
}

test("Access: desk endpoints reject lab roles and lab endpoints reject staff", async () => {
  await assert.rejects(
    () => listDeskTickets({ actor: LAB_ADMIN, query: {} }),
    (error) => statusOf(error) === 403,
  );
  await assert.rejects(
    () => getDeskTicket({ actor: LAB_ADMIN, ticketId: TICKET_ID }),
    (error) => statusOf(error) === 403,
  );
  await assert.rejects(
    () =>
      replyToTicket({
        actor: LAB_ADMIN,
        ticketId: TICKET_ID,
        message: "hello",
      }),
    (error) => statusOf(error) === 403,
  );
  await assert.rejects(
    () =>
      setTicketStatus({
        actor: LAB_ADMIN,
        ticketId: TICKET_ID,
        status: "CLOSED",
      }),
    (error) => statusOf(error) === 403,
  );
  await assert.rejects(
    () => listLabTickets({ actor: STAFF, query: {} }),
    (error) => statusOf(error) === 403,
  );
  await assert.rejects(
    () =>
      getLabTicket({
        actor: { ...LAB_ADMIN, laboratoryId: null },
        ticketId: TICKET_ID,
      }),
    (error) => statusOf(error) === 403,
  );
});

test("Lab view: scoped by laboratory and replies are masked as Natija Support Team", async () => {
  let captured;
  const restore = patch(prisma.supportTicket, "findFirst", async (args) => {
    captured = args;
    return {
      id: TICKET_ID,
      referenceCode: "SUP-20261129-ABCD",
      category: "TECHNICAL_ISSUE",
      status: "IN_PROGRESS",
      subject: "Analyzer timeout",
      description: "It timed out during calibration.",
      contactInfo: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      user: { email: "labtech@apex.test" },
      _count: { replies: 2 },
      replies: [
        {
          id: "r1",
          message: "We fixed it.",
          createdAt: new Date(),
          user: { email: STAFF.email, role: STAFF.role },
        },
        {
          id: "r2",
          message: "We checked locally.",
          createdAt: new Date(),
          user: { email: LAB_ADMIN.email, role: LAB_ADMIN.role },
        },
      ],
    };
  });

  try {
    const ticket = await getLabTicket({
      actor: LAB_ADMIN,
      ticketId: TICKET_ID,
    });

    assert.equal(captured.where.id, TICKET_ID);
    assert.equal(captured.where.laboratoryId, LAB_ID);
    assert.deepEqual(captured.select.replies.select.user.select, {
      email: true,
      role: true,
    });
    assert.deepEqual(ticket.replies[0].author, {
      displayName: "Natija Support Team",
    });
    assert.equal(ticket.replies[0].isStaff, true);
    assert.deepEqual(ticket.replies[1].author, {
      displayName: LAB_ADMIN.email,
    });
    assert.equal(ticket.replies[1].isStaff, false);
    assert.equal(ticket.replyCount, 2);
    assert.ok(!JSON.stringify(ticket).includes("staff@lms.test"));
  } finally {
    restore();
  }
});

test("Lab view: a ticket from another laboratory is a 404", async () => {
  const restore = patch(prisma.supportTicket, "findFirst", async () => null);

  try {
    await assert.rejects(
      () => getLabTicket({ actor: LAB_ADMIN, ticketId: TICKET_ID }),
      (error) => statusOf(error) === 404,
    );
  } finally {
    restore();
  }
});

test("Desk list: validates filters, paginates and builds the search clause", async () => {
  await assert.rejects(
    () => listDeskTickets({ actor: STAFF, query: { status: "BOGUS" } }),
    (error) => statusOf(error) === 400,
  );
  await assert.rejects(
    () => listDeskTickets({ actor: STAFF, query: { laboratoryId: "nope" } }),
    (error) => statusOf(error) === 400,
  );

  let findArgs;
  const restoreFind = patch(prisma.supportTicket, "findMany", async (args) => {
    findArgs = args;
    return [
      {
        id: TICKET_ID,
        referenceCode: "SUP-20261129-ABCD",
        category: "COMPLAINT",
        status: "OPEN",
        subject: "Slow printing",
        createdAt: new Date(),
        updatedAt: new Date(),
        laboratory: { id: LAB_ID, name: "Apex Pathology" },
        user: { id: LAB_ADMIN.id, email: LAB_ADMIN.email, role: "LAB_ADMIN" },
        _count: { replies: 0 },
      },
    ];
  });
  const restoreCount = patch(prisma.supportTicket, "count", async () => 41);
  const restoreTx = patch(prisma, "$transaction", async (queries) =>
    Promise.all(queries),
  );

  try {
    const result = await listDeskTickets({
      actor: SUPERADMIN,
      query: {
        status: "open,resolved",
        q: "analyzer",
        page: "2",
        limit: "60",
      },
    });

    assert.deepEqual(findArgs.where.status, { in: ["OPEN", "RESOLVED"] });
    assert.equal(findArgs.skip, 50);
    assert.equal(findArgs.take, 50);
    assert.deepEqual(findArgs.orderBy, { createdAt: "desc" });
    assert.deepEqual(findArgs.where.OR, [
      { referenceCode: { contains: "analyzer", mode: "insensitive" } },
      { subject: { contains: "analyzer", mode: "insensitive" } },
    ]);
    assert.equal(result.meta.total, 41);
    assert.equal(result.meta.totalPages, 1);
    assert.equal(result.tickets[0].submitter.displayName, LAB_ADMIN.email);
    assert.equal(result.tickets[0].submitter.email, LAB_ADMIN.email);
    assert.equal(result.tickets[0].submittedBy.email, LAB_ADMIN.email);
    assert.equal(result.tickets[0].replyCount, 0);
  } finally {
    restoreTx();
    restoreCount();
    restoreFind();
  }
});

test("Reply: first staff reply moves OPEN to IN_PROGRESS and writes an audit entry", async () => {
  const audits = [];
  const updates = [];
  const tx = makeReplyTx({ status: "OPEN", audits, updates });
  const restore = patch(prisma, "$transaction", async (fn) => fn(tx));

  try {
    const result = await replyToTicket({
      actor: STAFF,
      ticketId: TICKET_ID,
      message: "  We are looking into it.\u0000  ",
    });

    assert.equal(result.ticketStatus, "IN_PROGRESS");
    assert.equal(result.reply.message, "We are looking into it.");
    assert.equal(result.reply.author.displayName, STAFF.email);
    assert.equal(result.reply.author.email, STAFF.email);
    assert.equal(updates[0].data.status, "IN_PROGRESS");
    assert.deepEqual(
      audits.map(({ action }) => action),
      ["SUPPORT_TICKET_REPLIED", "SUPPORT_TICKET_STATUS_CHANGED"],
    );
    assert.equal(audits[0].entityId, "SUP-20261129-ABCD");
    assert.equal(audits[0].actorUserId, STAFF.id);
  } finally {
    restore();
  }
});

test("Reply: preserves RESOLVED and CLOSED status and validates message bounds", async () => {
  const audits = [];
  const updates = [];

  let tx = makeReplyTx({ status: "RESOLVED", audits, updates });
  let restore = patch(prisma, "$transaction", async (fn) => fn(tx));
  try {
    const result = await replyToTicket({
      actor: STAFF,
      ticketId: TICKET_ID,
      message: "Following up.",
    });
    assert.equal(result.ticketStatus, "RESOLVED");
  } finally {
    restore();
  }

  tx = makeReplyTx({ status: "CLOSED", audits, updates });
  restore = patch(prisma, "$transaction", async (fn) => fn(tx));
  try {
    const result = await replyToTicket({
      actor: STAFF,
      ticketId: TICKET_ID,
      message: "x",
    });
    assert.equal(result.ticketStatus, "CLOSED");
    assert.equal(result.reply.message, "x");
  } finally {
    restore();
  }

  await assert.rejects(
    () => replyToTicket({ actor: STAFF, ticketId: TICKET_ID, message: " " }),
    (error) => statusOf(error) === 400,
  );
  await assert.rejects(
    () =>
      replyToTicket({
        actor: STAFF,
        ticketId: TICKET_ID,
        message: "x".repeat(2001),
      }),
    (error) => statusOf(error) === 400,
  );
  await assert.rejects(
    () =>
      replyToTicket({
        actor: STAFF,
        ticketId: "not-a-uuid",
        message: "Hello there",
      }),
    (error) => statusOf(error) === 400,
  );
});

test("Lab reply: scopes by laboratory, reopens closed tickets and audits reply and status", async () => {
  const audits = [];
  const updates = [];
  const tx = {
    supportTicket: {
      findFirst: async (args) => {
        assert.deepEqual(args.where, {
          id: TICKET_ID,
          laboratoryId: LAB_ID,
        });
        return {
          id: TICKET_ID,
          referenceCode: "SUP-20261129-ABCD",
          status: "CLOSED",
          laboratoryId: LAB_ID,
        };
      },
      update: async (args) => {
        updates.push(args);
        return {};
      },
    },
    supportTicketReply: {
      create: async ({ data }) => ({
        id: "r1",
        message: data.message,
        createdAt: new Date(),
        user: { email: LAB_ADMIN.email, role: LAB_ADMIN.role },
      }),
    },
    auditLog: {
      create: async ({ data }) => {
        audits.push(data);
        return data;
      },
    },
  };
  const restore = patch(prisma, "$transaction", async (fn) => fn(tx));

  try {
    const result = await replyToLabTicket({
      actor: LAB_ADMIN,
      ticketId: TICKET_ID,
      message: "  Please reopen.\u0000 ",
    });

    assert.equal(result.reply.message, "Please reopen.");
    assert.equal(result.reply.author.displayName, LAB_ADMIN.email);
    assert.equal(result.reply.isStaff, false);
    assert.equal(result.ticketStatus, "OPEN");
    assert.equal(updates[0].data.status, "OPEN");
    assert.deepEqual(
      audits.map(({ action }) => action),
      ["SUPPORT_TICKET_REPLIED", "SUPPORT_TICKET_STATUS_CHANGED"],
    );
  } finally {
    restore();
  }
});

test("Status: changes status with an audit entry and rejects no-op or invalid values", async () => {
  const audits = [];
  const tx = {
    supportTicket: {
      findUnique: async () => ({
        id: TICKET_ID,
        referenceCode: "SUP-20261129-ABCD",
        status: "IN_PROGRESS",
        laboratoryId: LAB_ID,
      }),
      update: async ({ data }) => ({
        id: TICKET_ID,
        referenceCode: "SUP-20261129-ABCD",
        category: "COMPLAINT",
        status: data.status,
        subject: "Slow printing",
        createdAt: new Date(),
        updatedAt: new Date(),
        laboratory: { id: LAB_ID, name: "Apex Pathology" },
        user: { id: LAB_ADMIN.id, email: LAB_ADMIN.email, role: "LAB_ADMIN" },
        _count: { replies: 2 },
      }),
    },
    auditLog: {
      create: async ({ data }) => {
        audits.push(data);
        return data;
      },
    },
  };
  const restore = patch(prisma, "$transaction", async (fn) => fn(tx));

  try {
    const ticket = await setTicketStatus({
      actor: SUPERADMIN,
      ticketId: TICKET_ID,
      status: "resolved",
    });
    assert.equal(ticket.status, "RESOLVED");
    assert.equal(audits[0].action, "SUPPORT_TICKET_STATUS_CHANGED");
    assert.deepEqual(audits[0].details, {
      from: "IN_PROGRESS",
      to: "RESOLVED",
    });

    await assert.rejects(
      () =>
        setTicketStatus({
          actor: STAFF,
          ticketId: TICKET_ID,
          status: "IN_PROGRESS",
        }),
      (error) => statusOf(error) === 409,
    );
    await assert.rejects(
      () =>
        setTicketStatus({ actor: STAFF, ticketId: TICKET_ID, status: "DONE" }),
      (error) => statusOf(error) === 400,
    );
    await assert.rejects(
      () =>
        setTicketStatus({
          actor: STAFF,
          ticketId: TICKET_ID,
          status: undefined,
        }),
      (error) => statusOf(error) === 400,
    );
  } finally {
    restore();
  }
});

test("Onboarding: SUPERADMIN registers a laboratory with its first LAB_ADMIN", async () => {
  const created = {};
  const audits = [];
  const tx = {
    $queryRaw: async () => [],
    laboratory: {
      create: async ({ data }) => {
        created.laboratory = data;
        return { id: LAB_ID, ...data, isActive: true, createdAt: new Date() };
      },
      findUnique: async ({ where }) => ({ id: where.id, plan: "LIMITED" }),
    },
    user: {
      count: async () => 0,
      create: async ({ data, select }) => {
        created.user = data;
        created.userSelect = select;
        return {
          id: "66666666-6666-4666-8666-666666666666",
          ...data,
          isActive: true,
        };
      },
    },
    auditLog: {
      create: async ({ data }) => {
        audits.push(data);
        return data;
      },
    },
  };
  const restoreFind = patch(prisma.user, "findUnique", async () => null);
  const restoreTx = patch(prisma, "$transaction", async (fn) => fn(tx));

  try {
    const result = await registerLaboratoryWithAdmin({
      actor: SUPERADMIN,
      data: {
        laboratory: { name: "  Apex Pathology  ", phone: "0300 1234567" },
        admin: { email: "Owner@Apex.test ", password: "TempPass#2026" },
      },
    });

    assert.equal(created.laboratory.name, "Apex Pathology");
    assert.equal(created.user.email, "owner@apex.test");
    assert.equal(created.user.role, "LAB_ADMIN");
    assert.equal(created.user.laboratoryId, LAB_ID);
    assert.notEqual(created.user.passwordHash, "TempPass#2026");
    assert.equal(created.userSelect.passwordHash, undefined);
    assert.equal(result.admin.role, "LAB_ADMIN");
    assert.deepEqual(
      audits.map((entry) => entry.action),
      ["LABORATORY_CREATED", "USER_CREATED"],
    );
  } finally {
    restoreTx();
    restoreFind();
  }
});

test("Onboarding: rejects lab roles, bad payloads and duplicate admin emails", async () => {
  const goodData = {
    laboratory: { name: "Apex Pathology" },
    admin: { email: "owner@apex.test", password: "TempPass#2026" },
  };

  await assert.rejects(
    () => registerLaboratoryWithAdmin({ actor: LAB_ADMIN, data: goodData }),
    (error) => statusOf(error) === 403,
  );
  await assert.rejects(
    () => registerLaboratoryWithAdmin({ actor: STAFF, data: goodData }),
    (error) => statusOf(error) === 403,
  );
  await assert.rejects(
    () =>
      registerLaboratoryWithAdmin({
        actor: SUPERADMIN,
        data: { laboratory: {}, admin: goodData.admin },
      }),
    (error) => statusOf(error) === 400,
  );
  await assert.rejects(
    () =>
      registerLaboratoryWithAdmin({
        actor: SUPERADMIN,
        data: { laboratory: goodData.laboratory },
      }),
    (error) => statusOf(error) === 400,
  );
  await assert.rejects(
    () =>
      registerLaboratoryWithAdmin({
        actor: SUPERADMIN,
        data: {
          ...goodData,
          admin: { email: "owner@apex.test", password: "short" },
        },
      }),
    (error) => statusOf(error) === 400,
  );
  await assert.rejects(
    () =>
      registerLaboratoryWithAdmin({
        actor: SUPERADMIN,
        data: {
          laboratory: { name: "Apex", logoUrl: "https://x.test/a.png" },
          admin: goodData.admin,
        },
      }),
    (error) => statusOf(error) === 400,
  );

  const restoreFind = patch(prisma.user, "findUnique", async () => ({
    id: "existing",
  }));
  try {
    await assert.rejects(
      () => registerLaboratoryWithAdmin({ actor: SUPERADMIN, data: goodData }),
      (error) => statusOf(error) === 409,
    );
  } finally {
    restoreFind();
  }
});

test("Users: superadmin can create SUPPORT_STAFF without a laboratory; lab admins cannot", async () => {
  let createdData;
  const restoreTransaction = patch(prisma, "$transaction", async (fn) =>
    fn({
      user: {
        create: (args) => prisma.user.create(args),
      },
      auditLog: { create: (args) => prisma.auditLog.create(args) },
    }),
  );
  const restoreFind = patch(prisma.user, "findUnique", async () => null);
  const restoreCreate = patch(prisma.user, "create", async ({ data }) => {
    createdData = data;
    return {
      id: "77777777-7777-4777-8777-777777777777",
      ...data,
      isActive: true,
    };
  });
  const restoreAudit = patch(
    prisma.auditLog,
    "create",
    async ({ data }) => data,
  );

  try {
    await createUser({
      actor: SUPERADMIN,
      data: {
        email: "new.staff@lms.test",
        password: "TempPass#2026",
        role: "SUPPORT_STAFF",
      },
    });

    assert.equal(createdData.role, "SUPPORT_STAFF");
    assert.equal(createdData.laboratoryId, null);

    await assert.rejects(
      () =>
        createUser({
          actor: LAB_ADMIN,
          data: {
            email: "sneaky@apex.test",
            password: "TempPass#2026",
            role: "SUPPORT_STAFF",
          },
        }),
      (error) => statusOf(error) === 403,
    );
  } finally {
    restoreAudit();
    restoreCreate();
    restoreTransaction();
    restoreFind();
  }
});
