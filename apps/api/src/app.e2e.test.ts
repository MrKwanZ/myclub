import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { Prisma } from "@prisma/client";
import request from "supertest";
import { AppModule } from "./app.module";
import { configureApp } from "./create-app";
import { hashPassword } from "./password";
import { PrismaService } from "./prisma/prisma.service";
import { signToken } from "./token";

describe("NestJS API integration (mocked Prisma)", () => {
  let app: NestExpressApplication;
  let managerHash = "";

  const managerUser = {
    id: "u_manager",
    email: "manager@example.com",
    name: "Coach Sam",
    passwordHash: "",
    avatarUrl: "",
    contact: "",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    lastLoginAt: null as Date | null,
  };

  const playerUser = {
    id: "u_player",
    email: "player@example.com",
    name: "Alex Striker",
    passwordHash: "",
    avatarUrl: "",
    contact: "",
    createdAt: new Date("2026-01-02T00:00:00.000Z"),
    lastLoginAt: null as Date | null,
  };

  const adminUser = {
    id: "u_admin",
    email: "admin@myclub.app",
    name: "Administrator",
    passwordHash: "",
    avatarUrl: "",
    contact: "",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    lastLoginAt: null as Date | null,
  };

  const clubRecord = {
    id: "c_1",
    name: "North FC",
    description: "Local club",
    goals: "Win league",
    logoUrl: "",
    jerseys: [] as string[],
    attendanceAlertEnabled: false,
    attendanceAlertPercent: null as number | null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  const mockPrisma = {
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) => {
        const all = [managerUser, playerUser, adminUser];
        if (where.id) return all.find((u) => u.id === where.id) ?? null;
        if (where.email) return all.find((u) => u.email === where.email) ?? null;
        return null;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const u = [managerUser, playerUser, adminUser].find((row) => row.id === where.id);
        if (!u) throw new Error("User not found");
        const memberships =
          u.id === adminUser.id
            ? [{ clubId: clubRecord.id, role: "admin", club: { id: clubRecord.id, name: clubRecord.name, logoUrl: "" } }]
            : u.id === managerUser.id
              ? [{ clubId: clubRecord.id, role: "manager", club: { id: clubRecord.id, name: clubRecord.name, logoUrl: "" } }]
              : [{ clubId: clubRecord.id, role: "player", club: { id: clubRecord.id, name: clubRecord.name, logoUrl: "" } }];
        return {
          id: u.id,
          email: u.email,
          name: u.name,
          avatarUrl: u.avatarUrl,
          contact: u.contact,
          memberships,
        };
      },
      findMany: async () => [
        {
          id: managerUser.id,
          email: managerUser.email,
          name: managerUser.name,
          createdAt: managerUser.createdAt,
          lastLoginAt: managerUser.lastLoginAt,
          memberships: [
            { id: "m_1", role: "manager", clubId: clubRecord.id, club: { name: clubRecord.name } },
          ],
        },
      ],
      create: async ({ data }: { data: { email: string; name: string } }) => {
        if (data.email === managerUser.email) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint", {
            code: "P2002",
            clientVersion: "6.19.3",
          });
        }
        return { ...playerUser, id: playerUser.id, email: data.email, name: data.name };
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        if (where.id === managerUser.id && data.lastLoginAt instanceof Date) {
          managerUser.lastLoginAt = data.lastLoginAt;
        }
        return managerUser;
      },
    },
    club: {
      findMany: async () => [clubRecord],
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === clubRecord.id ? clubRecord : null,
      create: async ({ data }: { data: { name: string; description: string; goals: string } }) => ({
        ...clubRecord,
        id: "c_new",
        name: data.name,
        description: data.description,
        goals: data.goals,
      }),
    },
    membership: {
      findFirst: async ({ where }: { where: { userId?: string; role?: string } }) => {
        if (where.userId === adminUser.id && where.role === "admin") {
          return { id: "m_admin", userId: adminUser.id, clubId: clubRecord.id, role: "admin" };
        }
        return null;
      },
      findUnique: async ({ where }: { where: { userId_clubId: { userId: string; clubId: string } } }) => {
        const { userId, clubId } = where.userId_clubId;
        if (clubId !== clubRecord.id) return null;
        if (userId === managerUser.id) return { id: "m_1", userId, clubId, role: "manager" };
        if (userId === playerUser.id) return { id: "m_2", userId, clubId, role: "player" };
        return null;
      },
    },
    player: {
      findFirst: async ({ where }: { where: { id?: string; clubId?: string; userId?: string } }) => {
        if (where.id === "p_1" && where.clubId === clubRecord.id) {
          return {
            id: "p_1",
            clubId: clubRecord.id,
            name: "Alex Striker",
            position: "Forward",
            shirtNumber: 9,
            contact: "",
            status: "active",
            goals: 3,
            assists: 1,
            yellowCards: 0,
            redCards: 0,
            playedMinutes: 90,
            saves: 0,
            comments: "",
            performanceGoals: "",
            injuryArea: "",
            expectedReturnDate: null,
            leaveStart: null,
            leaveEnd: null,
            userId: null,
          };
        }
        return null;
      },
      findUniqueOrThrow: async () => ({
        id: "p_1",
        clubId: clubRecord.id,
        name: "Alex Striker",
        position: "Forward",
        shirtNumber: 9,
        contact: "",
        status: "active",
        goals: 3,
        assists: 1,
        yellowCards: 0,
        redCards: 0,
        playedMinutes: 90,
        saves: 0,
        comments: "",
        performanceGoals: "",
        injuryArea: "",
        expectedReturnDate: null,
        leaveStart: null,
        leaveEnd: null,
        userId: playerUser.id,
        user: { email: playerUser.email },
      }),
      findMany: async () => [],
      count: async () => 1,
    },
    event: {
      findFirst: async ({ where }: { where: { id?: string; clubId?: string } }) => {
        if (where.id === "e_1" && where.clubId === clubRecord.id) {
          return {
            id: "e_1",
            clubId: clubRecord.id,
            name: "League Match",
            type: "match",
            date: new Date("2026-12-10T00:00:00.000Z"),
            startTime: "19:00",
            location: "Main Field",
            notes: "",
            opponent: "South FC",
            scoreFor: null,
            scoreAgainst: null,
            result: null,
            lineup: null,
          };
        }
        return null;
      },
      findMany: async () => [],
      groupBy: async () => [],
    },
    attendance: {
      findMany: async () => [],
      createMany: async () => ({ count: 0 }),
    },
    transaction: {
      findMany: async () => [
        {
          id: "t_1",
          clubId: clubRecord.id,
          type: "income",
          amount: { toFixed: (d: number) => (150).toFixed(d), toString: () => "150.00" },
          date: new Date("2026-12-01T00:00:00.000Z"),
          item: "Dues",
          notes: "",
        },
        {
          id: "t_2",
          clubId: clubRecord.id,
          type: "expense",
          amount: { toFixed: (d: number) => (40.5).toFixed(d), toString: () => "40.50" },
          date: new Date("2026-12-02T00:00:00.000Z"),
          item: "Balls",
          notes: "",
        },
      ],
      create: async ({ data }: { data: { type: string; amount: string; date: Date; item: string; notes: string } }) => ({
        id: "t_3",
        clubId: clubRecord.id,
        type: data.type,
        amount: { toFixed: (d: number) => Number(data.amount).toFixed(d), toString: () => data.amount },
        date: data.date,
        item: data.item,
        notes: data.notes,
      }),
    },
    inventoryItem: {
      findMany: async () => [
        { id: "inv_1", clubId: clubRecord.id, item: "Match Ball", type: "Ball", quantity: 8, notes: "" },
      ],
      create: async ({ data }: { data: { item: string; type: string; quantity: number; notes: string } }) => ({
        id: "inv_2",
        clubId: clubRecord.id,
        ...data,
      }),
    },
    notification: {
      findMany: async () => [],
      create: async ({ data }: { data: { clubId: string | null; title: string; description: string; variant: string; kind: string; eventDate: Date | null } }) => ({
        id: "n_1",
        ...data,
        createdAt: new Date("2026-12-04T00:00:00.000Z"),
      }),
    },
    $transaction: async <T,>(fn: (tx: unknown) => Promise<T>) =>
      fn({
        player: { update: async () => ({}) },
        membership: { create: async () => ({}) },
      }),
  };

  before(async () => {
    managerHash = await hashPassword("secret123");
    managerUser.passwordHash = managerHash;
    playerUser.passwordHash = managerHash;
    adminUser.passwordHash = managerHash;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app);
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  it("GET /health returns { ok: true }", async () => {
    const res = await request(app.getHttpServer()).get("/health");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  });

  it("handles malformed JSON with 400 { error: 'Expected JSON.' }", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send("{not-json");
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Expected JSON." });
  });

  it("POST /auth/register returns 201 on success and 409 on duplicate email", async () => {
    const ok = await request(app.getHttpServer())
      .post("/auth/register")
      .send({ name: "New User", email: "new@example.com", password: "password123" });
    assert.equal(ok.status, 201);
    assert.ok(ok.body.user);

    const dup = await request(app.getHttpServer())
      .post("/auth/register")
      .send({ name: "Coach Sam", email: managerUser.email, password: "password123" });
    assert.equal(dup.status, 409);
    assert.deepEqual(dup.body, { error: "An account with that email already exists." });
  });

  it("POST /auth/login returns 200 with bearer token and validates credentials", async () => {
    const missing = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "ghost@example.com", password: "secret123" });
    assert.equal(missing.status, 401);
    assert.deepEqual(missing.body, { error: "User does not exist" });

    const badPass = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: managerUser.email, password: "wrongpassword" });
    assert.equal(badPass.status, 401);
    assert.deepEqual(badPass.body, { error: "Incorrect password" });

    const ok = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: managerUser.email, password: "secret123" });
    assert.equal(ok.status, 200);
    assert.equal(typeof ok.body.token, "string");
    assert.equal(ok.body.user.email, managerUser.email);
  });

  it("enforces AuthGuard, ClubMemberGuard, ClubManagerGuard, and AdminGuard", async () => {
    const managerToken = signToken(managerUser.id);
    const playerToken = signToken(playerUser.id);
    const adminToken = signToken(adminUser.id);

    const noAuth = await request(app.getHttpServer()).get("/auth/me");
    assert.equal(noAuth.status, 401);
    assert.deepEqual(noAuth.body, { error: "Sign in required." });

    const notMember = await request(app.getHttpServer())
      .get("/clubs/c_other")
      .set("Authorization", `Bearer ${managerToken}`);
    assert.equal(notMember.status, 403);
    assert.deepEqual(notMember.body, { error: "You are not a member of this club." });

    const playerDashboard = await request(app.getHttpServer())
      .get(`/clubs/${clubRecord.id}/dashboard`)
      .set("Authorization", `Bearer ${playerToken}`);
    assert.equal(playerDashboard.status, 403);
    assert.deepEqual(playerDashboard.body, { error: "Only a manager can do that." });

    const adminDashboard = await request(app.getHttpServer())
      .get(`/clubs/${clubRecord.id}/dashboard`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(adminDashboard.status, 200);
    assert.equal(adminDashboard.body.balance, "109.50");

    const playerStats = await request(app.getHttpServer())
      .get(`/clubs/${clubRecord.id}/stats`)
      .set("Authorization", `Bearer ${playerToken}`);
    assert.equal(playerStats.status, 403);

    const managerStats = await request(app.getHttpServer())
      .get(`/clubs/${clubRecord.id}/stats`)
      .set("Authorization", `Bearer ${managerToken}`);
    assert.equal(managerStats.status, 200);
    assert.equal(typeof managerStats.body.matchesPlayed, "number");
    assert.equal(Array.isArray(managerStats.body.topScorers), true);

    const nonAdmin = await request(app.getHttpServer())
      .get("/admin/users")
      .set("Authorization", `Bearer ${managerToken}`);
    assert.equal(nonAdmin.status, 403);
    assert.deepEqual(nonAdmin.body, { error: "Only an administrator can do that." });

    const asAdmin = await request(app.getHttpServer())
      .get("/admin/users")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(asAdmin.status, 200);
    assert.equal(asAdmin.body.users.length, 1);
  });

  it("handles multipart avatar preview upload and rejects non-images", async () => {
    const token = signToken(managerUser.id);
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

    const ok = await request(app.getHttpServer())
      .post("/auth/avatar?commit=0")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", pngBytes, { filename: "avatar.png", contentType: "image/png" });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.avatarUrl.startsWith("data:image/png;base64,"));

    const invalid = await request(app.getHttpServer())
      .post("/auth/avatar?commit=0")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", Buffer.from("plain text"), { filename: "note.txt", contentType: "text/plain" });
    assert.equal(invalid.status, 400);
    assert.deepEqual(invalid.body, { error: "Use a JPG or PNG image." });
  });

  it("preserves dynamic status codes and player-only guards on players, events, transactions, inventory, and me", async () => {
    const managerToken = signToken(managerUser.id);
    const playerToken = signToken(playerUser.id);

    const linkedExisting = await request(app.getHttpServer())
      .post(`/clubs/${clubRecord.id}/players/p_1/account`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ email: playerUser.email });
    assert.equal(linkedExisting.status, 200);
    assert.equal(linkedExisting.body.linkedExisting, true);

    const managerStatus = await request(app.getHttpServer())
      .post(`/clubs/${clubRecord.id}/me/status`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({});
    assert.equal(managerStatus.status, 403);
    assert.deepEqual(managerStatus.body, { error: "Only a player can report a status." });

    const playerSpoofAttendance = await request(app.getHttpServer())
      .put(`/clubs/${clubRecord.id}/events/e_1/attendance`)
      .set("Authorization", `Bearer ${playerToken}`)
      .send({ playerId: "p_other", status: "present" });
    assert.equal(playerSpoofAttendance.status, 403);
    assert.deepEqual(playerSpoofAttendance.body, { error: "Players can only reply for themselves." });

    const txList = await request(app.getHttpServer())
      .get(`/clubs/${clubRecord.id}/transactions`)
      .set("Authorization", `Bearer ${managerToken}`);
    assert.equal(txList.status, 200);
    assert.equal(txList.body.balance, "109.50");
    assert.equal(txList.body.transactions.length, 2);

    const invCreate = await request(app.getHttpServer())
      .post(`/clubs/${clubRecord.id}/inventory`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ item: "Cones", type: "Training", quantity: 20, notes: "Orange" });
    assert.equal(invCreate.status, 201);
    assert.equal(invCreate.body.item.item, "Cones");

    const notifCreate = await request(app.getHttpServer())
      .post("/me/notifications")
      .set("Authorization", `Bearer ${managerToken}`)
      .send({
        clubId: clubRecord.id,
        title: "Saved",
        description: "Done",
        variant: "success",
        kind: "event",
      });
    assert.equal(notifCreate.status, 201);
    assert.equal(notifCreate.body.notification.title, "Saved");
  });
});
